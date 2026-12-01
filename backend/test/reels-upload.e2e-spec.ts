import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { existsSync } from 'fs';
import { readFile, readdir } from 'fs/promises';
import { join } from 'path';
import * as request from 'supertest';
import { bearerFor, FakeAuthModule } from '../src/auth/testing/fake-auth.module';
import { DatabaseModule } from '../src/database/database.module';
import { PrismaService } from '../src/database/prisma.service';
import { ReelsModule } from '../src/reels/reels.module';
import { TranscodingService } from '../src/reels/transcoding.service';
import { REEL_UPLOAD_DIR } from '../src/reels/upload/reel-upload.storage';
import { StorageService } from '../src/storage/storage.service';
import { createFixtureDir, generateVideo, removeFixtureDir, writeFixture } from './fixtures/video-fixtures';

jest.setTimeout(60_000);

describe('POST /reels/upload (e2e, real ffmpeg and database)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let dir: string;
  const fixtures: Record<string, string> = {};
  const author = randomUUID();
  const stored: { path: string; width: number; height: number; exists: boolean }[] = [];
  const originalEnv = { mb: process.env.REELS_MAX_UPLOAD_MB, seconds: process.env.REELS_MAX_DURATION_SECONDS };

  const storage = {
    uploadVideo: jest.fn(),
    deleteVideo: jest.fn().mockResolvedValue(undefined),
    generateVideoUrl: (key: string) => `https://cdn.test/video/authenticated/s--sig--/${key}.mp4`,
    generateVideoThumbnailUrl: (key: string) => `https://cdn.test/video/authenticated/s--sig--/${key}.jpg`,
  };

  const upload = (userId: string | null = author) => {
    const req = request(app.getHttpServer()).post('/reels/upload').set('Connection', 'keep-alive');
    return userId ? req.set('Authorization', bearerFor(userId)) : req;
  };

  const get = (url: string) => request(app.getHttpServer()).get(url).set('Authorization', bearerFor(author));

  beforeAll(async () => {
    process.env.REELS_MAX_UPLOAD_MB = '8';
    process.env.REELS_MAX_DURATION_SECONDS = '4';
    dir = await createFixtureDir();
    const at = (name: string) => join(dir, name);
    fixtures.portrait = await generateVideo(at('portrait.mp4'), { width: 1080, height: 1920, seconds: 2, format: 'mp4', audio: true, fps: 60 });
    fixtures.webm = await generateVideo(at('clip.webm'), { width: 640, height: 360, seconds: 2, format: 'webm' });
    fixtures.mov = await generateVideo(at('clip.mov'), { width: 640, height: 480, seconds: 2, format: 'mov' });
    fixtures.tiny = await generateVideo(at('tiny.mov'), { width: 96, height: 64, seconds: 1.5, format: 'mov', fps: 10, plain: true });
    fixtures.long = await generateVideo(at('long.mp4'), { width: 160, height: 120, seconds: 6, format: 'mp4' });
    fixtures.text = await writeFixture(at('notes.mp4'), 'definitely not a video');

    const moduleRef = await Test.createTestingModule({ imports: [FakeAuthModule, DatabaseModule, ReelsModule] })
      .overrideProvider(StorageService)
      .useValue(storage)
      .compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await prisma.reel.deleteMany({ where: { authorId: author } });
    await app.close();
    await removeFixtureDir(dir);
    process.env.REELS_MAX_UPLOAD_MB = originalEnv.mb;
    process.env.REELS_MAX_DURATION_SECONDS = originalEnv.seconds;
    if (originalEnv.mb === undefined) delete process.env.REELS_MAX_UPLOAD_MB;
    if (originalEnv.seconds === undefined) delete process.env.REELS_MAX_DURATION_SECONDS;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    stored.length = 0;
    storage.uploadVideo.mockImplementation(async (path: string) => {
      const probe = await app.get(TranscodingService).probe(path, 'mp4');
      stored.push({ path, width: probe.width, height: probe.height, exists: existsSync(path) });
      return { public_id: `reels/${randomUUID()}` };
    });
  });

  afterEach(async () => {
    const leftovers = existsSync(REEL_UPLOAD_DIR) ? await readdir(REEL_UPLOAD_DIR) : [];
    expect(leftovers).toEqual([]);
  });

  describe('accepts', () => {
    it('a portrait MP4 -> 201, compressed and saved', async () => {
      const res = await upload()
        .field('caption', '  Hello campus!  ')
        .attach('video', fixtures.portrait, { contentType: 'video/mp4' })
        .expect(201);

      expect(res.body).toMatchObject({
        authorId: author,
        caption: 'Hello campus!',
        width: 720,
        height: 1280,
        originalSizeBytes: (await readFile(fixtures.portrait)).length,
      });
      expect(res.body.sizeBytes).toBeLessThan(res.body.originalSizeBytes);
      expect(res.body.durationSeconds).toBeCloseTo(2, 0);
      expect(res.body.videoUrl).toMatch(/^https:\/\/cdn\.test\/video\/authenticated\/s--sig--\/reels\/.+\.mp4$/);
      expect(res.body.thumbnailUrl).toMatch(/\.jpg$/);
      expect(stored).toEqual([expect.objectContaining({ width: 720, height: 1280, exists: true })]);
      expect(existsSync(stored[0].path)).toBe(false);

      const row = await prisma.reel.findUnique({ where: { id: res.body.id } });
      expect(row).toMatchObject({ authorId: author, caption: 'Hello campus!', status: 'visible', width: 720, height: 1280 });
    });

    it.each([
      ['a WebM', 'webm', 'video/webm'],
      ['a QuickTime MOV', 'mov', 'video/quicktime'],
    ])('%s -> 201', async (_case, name, contentType) => {
      const res = await upload().attach('video', fixtures[name], { contentType }).expect(201);

      expect(res.body.caption).toBeNull();
      expect(stored).toHaveLength(1);
    });
  });

  describe('rejects and never stores', () => {
    it.each([
      ['a video over the duration limit -> 422', 'long', 'video/mp4', 422],
      ['a text file named .mp4 -> 415', 'text', 'video/mp4', 415],
    ])('%s', async (_case, name, contentType, status) => {
      await upload().attach('video', fixtures[name], { contentType }).expect(status);
    });

    it('an unsupported extension -> 415', async () => {
      await upload().attach('video', fixtures.tiny, { filename: 'clip.avi', contentType: 'video/x-msvideo' }).expect(415);
    });

    it('a file over the size limit -> 413', async () => {
      await upload()
        .attach('video', Buffer.alloc(8 * 1024 * 1024 + 1, 1), { filename: 'big.mp4', contentType: 'video/mp4' })
        .expect(413);
    });

    it('a missing file -> 400', async () => {
      await upload().field('caption', 'no video').expect(400);
    });

    it('extra form fields sent before the file -> 400, without leaving a partial file behind', async () => {
      await upload()
        .field('caption', 'hi')
        .field('authorId', randomUUID())
        .attach('video', fixtures.portrait, { contentType: 'video/mp4' })
        .expect(400);
    });

    it('a caption over 300 characters -> 400', async () => {
      await upload()
        .field('caption', 'x'.repeat(301))
        .attach('video', fixtures.tiny, { contentType: 'video/quicktime' })
        .expect(400);
    });

    it('a request without an access token -> 401', async () => {
      await upload(null).attach('video', fixtures.tiny, { contentType: 'video/quicktime' }).expect(401);
    });

    afterEach(() => {
      expect(storage.uploadVideo).not.toHaveBeenCalled();
    });
  });

  it('returns 503 and saves nothing when storage is unavailable', async () => {
    storage.uploadVideo.mockRejectedValue(new Error('Must supply api_key'));
    const before = await prisma.reel.count({ where: { authorId: author } });

    await upload().attach('video', fixtures.mov, { contentType: 'video/quicktime' }).expect(503);

    expect(await prisma.reel.count({ where: { authorId: author } })).toBe(before);
  });

  describe('GET /reels', () => {
    it('lists reels newest first and pages with a cursor', async () => {
      const first = await upload().field('caption', 'first').attach('video', fixtures.tiny, { contentType: 'video/quicktime' }).expect(201);
      const second = await upload().field('caption', 'second').attach('video', fixtures.tiny, { contentType: 'video/quicktime' }).expect(201);

      const feed = await get('/reels?limit=30').expect(200);
      const ids = feed.body.items.map((item: { id: string }) => item.id);
      expect(ids.indexOf(second.body.id)).toBeGreaterThanOrEqual(0);
      expect(ids.indexOf(second.body.id)).toBeLessThan(ids.indexOf(first.body.id));

      const page = await get('/reels?limit=1').expect(200);
      const next = await get(`/reels?limit=1&cursor=${page.body.nextCursor}`).expect(200);
      expect(page.body.items).toHaveLength(1);
      expect(next.body.items).toHaveLength(1);
      expect(next.body.items[0].id).not.toBe(page.body.items[0].id);
      expect(new Date(next.body.items[0].createdAt).getTime()).toBeLessThanOrEqual(new Date(page.body.items[0].createdAt).getTime());
    });

    it('returns one reel and 404 for an unknown id', async () => {
      const created = await upload().attach('video', fixtures.mov, { contentType: 'video/quicktime' }).expect(201);

      const res = await get(`/reels/${created.body.id}`).expect(200);
      expect(res.body).toMatchObject({ id: created.body.id, videoUrl: expect.stringContaining('.mp4') });
      await get(`/reels/${randomUUID()}`).expect(404);
      await get('/reels/not-a-uuid').expect(400);
      await request(app.getHttpServer()).get(`/reels/${created.body.id}`).expect(401);
    });
  });
});
