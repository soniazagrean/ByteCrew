import { ServiceUnavailableException, UnprocessableEntityException, UnsupportedMediaTypeException } from '@nestjs/common';
import { readdir } from 'fs/promises';
import { join } from 'path';
import {
  HLS_PLAYLIST,
  createFixtureDir,
  generateAudioOnly,
  generateVideo,
  removeFixtureDir,
  writeFixture,
} from '../../test/fixtures/video-fixtures';
import { TranscodingService } from './transcoding.service';
import { ValidatedVideoFile } from './upload/reel-upload.constants';

jest.setTimeout(60_000);

const ENV_KEYS = ['REELS_MAX_DURATION_SECONDS', 'REELS_TRANSCODE_TIMEOUT_MS', 'FFMPEG_PATH', 'FFPROBE_PATH'] as const;

describe('TranscodingService (real ffmpeg)', () => {
  const originalEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  let dir: string;
  const fixtures: Record<string, string> = {};
  const input = (name: string, container: ValidatedVideoFile['container'] = 'mp4'): ValidatedVideoFile => ({
    path: fixtures[name],
    sizeBytes: 1,
    container,
  });

  beforeAll(async () => {
    dir = await createFixtureDir();
    const at = (name: string) => join(dir, name);
    fixtures.portrait = await generateVideo(at('portrait.mp4'), {
      width: 1080,
      height: 1920,
      seconds: 2,
      format: 'mp4',
      audio: true,
      fps: 60,
      location: '+46.7712+023.6236/',
    });
    fixtures.small = await generateVideo(at('small.mp4'), { width: 320, height: 240, seconds: 2, format: 'mp4' });
    fixtures.rotated = await generateVideo(at('rotated.mp4'), { width: 1280, height: 720, seconds: 2, format: 'mp4', rotation: 90 });
    fixtures.webm = await generateVideo(at('clip.webm'), { width: 640, height: 360, seconds: 2, format: 'webm', audio: true });
    fixtures.mov = await generateVideo(at('clip.mov'), { width: 640, height: 480, seconds: 2, format: 'mov' });
    fixtures.long = await generateVideo(at('long.mp4'), { width: 160, height: 120, seconds: 6, format: 'mp4' });
    fixtures.short = await generateVideo(at('short.mp4'), { width: 160, height: 120, seconds: 0.4, format: 'mp4' });
    fixtures.huge = await generateVideo(at('huge.mp4'), { width: 4200, height: 64, seconds: 1.2, format: 'mp4' });
    fixtures.audioOnly = await generateAudioOnly(at('audio.mp4'), 2);
    fixtures.playlist = await writeFixture(at('playlist.mp4'), HLS_PLAYLIST);
    fixtures.garbage = await writeFixture(at('garbage.mp4'), Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(200, 7)]));
  });

  afterAll(async () => {
    await removeFixtureDir(dir);
    for (const key of ENV_KEYS) {
      if (originalEnv[key] === undefined) delete process.env[key];
      else process.env[key] = originalEnv[key];
    }
  });

  beforeEach(() => {
    for (const key of ENV_KEYS) delete process.env[key];
    process.env.REELS_MAX_DURATION_SECONDS = '4';
  });

  afterEach(async () => {
    const leftovers = (await readdir(dir)).filter((name) => !Object.values(fixtures).includes(join(dir, name)));
    expect(leftovers).toEqual([]);
  });

  describe('compress', () => {
    it('downscales a portrait video to 720x1280 at most 30 fps, as H.264/AAC MP4 without metadata', async () => {
      const service = new TranscodingService();

      const result = await service.compress(input('portrait'));
      try {
        expect(result).toMatchObject({ width: 720, height: 1280 });
        expect(result.durationSeconds).toBeCloseTo(2, 0);
        expect(result.path.endsWith('.mp4')).toBe(true);

        const probe = await service.probe(result.path, 'mp4');
        expect(probe).toMatchObject({ width: 720, height: 1280, hasAudio: true });
        const { execFileSync } = await import('child_process');
        const ffprobe = (await import('@ffprobe-installer/ffprobe')).path;
        const info = JSON.parse(
          execFileSync(ffprobe, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', result.path]).toString(),
        );
        const video = info.streams.find((s: { codec_type: string }) => s.codec_type === 'video');
        const audio = info.streams.find((s: { codec_type: string }) => s.codec_type === 'audio');
        expect(video.codec_name).toBe('h264');
        expect(video.pix_fmt).toBe('yuv420p');
        expect(video.r_frame_rate).toBe('30/1');
        expect(audio.codec_name).toBe('aac');
        expect(JSON.stringify(info.format.tags ?? {})).not.toContain('46.7712');
      } finally {
        const { rm } = await import('fs/promises');
        await rm(result.path, { force: true });
      }
    });

    it('never upscales a small video', async () => {
      const result = await new TranscodingService().compress(input('small'));
      await import('fs/promises').then(({ rm }) => rm(result.path));

      expect(result).toMatchObject({ width: 320, height: 240 });
    });

    it('applies the rotation of phone videos', async () => {
      const result = await new TranscodingService().compress(input('rotated'));
      await import('fs/promises').then(({ rm }) => rm(result.path));

      expect(result).toMatchObject({ width: 720, height: 1280 });
    });

    it.each([
      ['webm', 'webm'],
      ['mov', 'mov'],
    ] as const)('converts %s to MP4', async (name, container) => {
      const result = await new TranscodingService().compress(input(name, container));
      await import('fs/promises').then(({ rm }) => rm(result.path));

      expect(result.path.endsWith('.mp4')).toBe(true);
      expect(result.sizeBytes).toBeGreaterThan(0);
    });

    it('rejects a video longer than REELS_MAX_DURATION_SECONDS with 422', async () => {
      await expect(new TranscodingService().compress(input('long'))).rejects.toThrow(
        new UnprocessableEntityException('Videos can be at most 4 seconds long.'),
      );
    });

    it('rejects a video shorter than one second with 422', async () => {
      await expect(new TranscodingService().compress(input('short'))).rejects.toBeInstanceOf(UnprocessableEntityException);
    });

    it('rejects a resolution above 4096 pixels with 422', async () => {
      await expect(new TranscodingService().compress(input('huge'))).rejects.toThrow(/resolution is too high/);
    });

    it.each([
      ['a file without a video track', 'audioOnly'],
      ['an HLS playlist disguised as MP4', 'playlist'],
      ['a corrupted MP4', 'garbage'],
    ])('rejects %s with 415', async (_case, name) => {
      await expect(new TranscodingService().compress(input(name))).rejects.toBeInstanceOf(UnsupportedMediaTypeException);
    });

    it('stops a transcode that exceeds REELS_TRANSCODE_TIMEOUT_MS', async () => {
      process.env.REELS_TRANSCODE_TIMEOUT_MS = '1';

      await expect(new TranscodingService().compress(input('portrait'))).rejects.toThrow(/could not be processed/);
    });

    it.each(['FFMPEG_PATH', 'FFPROBE_PATH'])('reports 503 when the binary in %s is missing', async (key) => {
      process.env[key] = join(dir, 'no-such-binary');

      await expect(new TranscodingService().compress(input('small'))).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });

  it('runs at most REELS_TRANSCODE_CONCURRENCY transcodes at a time', async () => {
    process.env.REELS_TRANSCODE_CONCURRENCY = '1';
    const service = new TranscodingService();
    const internals = service as unknown as { transcode: (...args: unknown[]) => Promise<void> };
    const original = internals.transcode.bind(service);
    let active = 0;
    let peak = 0;
    internals.transcode = async (...args: unknown[]) => {
      active++;
      peak = Math.max(peak, active);
      try {
        await original(...args);
      } finally {
        active--;
      }
    };

    const results = await Promise.all([service.compress(input('small')), service.compress(input('small'))]);
    const { rm } = await import('fs/promises');
    await Promise.all(results.map((result) => rm(result.path)));
    delete process.env.REELS_TRANSCODE_CONCURRENCY;

    expect(peak).toBe(1);
  });
});
