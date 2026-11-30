import { execFile } from 'child_process';
import { mkdtemp, rm, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { promisify } from 'util';
import ffmpegStatic = require('ffmpeg-static');

const run = promisify(execFile);

export interface VideoFixtureOptions {
  width: number;
  height: number;
  seconds: number;
  format: 'mp4' | 'mov' | 'webm';
  audio?: boolean;
  fps?: number;
  rotation?: number;
  location?: string;
  plain?: boolean;
}

export function ffmpegBinary(): string {
  const bundled = ffmpegStatic as unknown;
  const path = typeof bundled === 'string' ? bundled : (bundled as { default?: string }).default;
  if (!path) {
    throw new Error('ffmpeg-static is not available on this platform');
  }
  return path;
}

export async function createFixtureDir(): Promise<string> {
  return mkdtemp(join(tmpdir(), 'reel-fixtures-'));
}

export async function removeFixtureDir(dir: string): Promise<void> {
  await rm(dir, { recursive: true, force: true });
}

export async function generateVideo(path: string, options: VideoFixtureOptions): Promise<string> {
  const { width, height, seconds, format, audio = false, fps = 30 } = options;
  const video = format === 'webm' ? ['-c:v', 'libvpx', '-b:v', '300k', '-deadline', 'realtime'] : ['-c:v', 'libx264', '-preset', 'ultrafast'];
  const sound = audio ? ['-f', 'lavfi', '-i', `sine=frequency=440:duration=${seconds}`] : [];
  const soundCodec = audio ? (format === 'webm' ? ['-c:a', 'libopus'] : ['-c:a', 'aac']) : [];
  const metadata = options.location ? ['-metadata', `location=${options.location}`] : [];
  const target = options.rotation ? `${path}.unrotated.${format}` : path;

  await run(ffmpegBinary(), [
    '-v', 'error', '-y',
    '-f', 'lavfi', '-i', `${options.plain ? 'color=c=gray:' : 'testsrc2='}size=${width}x${height}:rate=${fps}`,
    ...sound,
    '-t', String(seconds),
    ...video, ...soundCodec, ...metadata,
    '-f', format, target,
  ]);

  if (options.rotation) {
    await run(ffmpegBinary(), ['-v', 'error', '-y', '-display_rotation', String(options.rotation), '-i', target, '-c', 'copy', path]);
    await rm(target, { force: true });
  }
  return path;
}

export async function generateAudioOnly(path: string, seconds: number): Promise<string> {
  await run(ffmpegBinary(), ['-v', 'error', '-y', '-f', 'lavfi', '-i', `sine=frequency=440:duration=${seconds}`, '-c:a', 'aac', '-f', 'mp4', path]);
  return path;
}

export async function writeFixture(path: string, content: string | Buffer): Promise<string> {
  await writeFile(path, content);
  return path;
}

export const HLS_PLAYLIST = '#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:0\n#EXTINF:10.0,\nhttp://169.254.169.254/latest/meta-data\n#EXT-X-ENDLIST\n';
