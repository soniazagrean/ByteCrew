export const REEL_VIDEO_FIELD = 'video';
export const REEL_CAPTION_MAX_LENGTH = 300;

export type VideoContainer = 'mp4' | 'mov' | 'webm';

export const VIDEO_EXTENSIONS: Record<string, VideoContainer> = {
  mp4: 'mp4',
  m4v: 'mp4',
  mov: 'mov',
  webm: 'webm',
};

export const VIDEO_DECLARED_TYPES: Record<VideoContainer, readonly string[]> = {
  mp4: ['video/mp4', 'video/x-m4v'],
  mov: ['video/quicktime'],
  webm: ['video/webm'],
};

export const FFMPEG_DEMUXERS: Record<VideoContainer, string> = {
  mp4: 'mov',
  mov: 'mov',
  webm: 'matroska',
};

export interface ValidatedVideoFile {
  path: string;
  sizeBytes: number;
  container: VideoContainer;
}

export interface ReelUploadLimits {
  maxUploadBytes: number;
  maxDurationSeconds: number;
  minDurationSeconds: number;
  maxInputDimension: number;
  transcodeTimeoutMs: number;
  transcodeConcurrency: number;
}

export function resolveReelUploadLimits(env: NodeJS.ProcessEnv = process.env): ReelUploadLimits {
  return {
    maxUploadBytes: Math.floor(readPositiveNumber(env, 'REELS_MAX_UPLOAD_MB', 100) * 1024 * 1024),
    maxDurationSeconds: readPositiveNumber(env, 'REELS_MAX_DURATION_SECONDS', 60),
    minDurationSeconds: 1,
    maxInputDimension: 4096,
    transcodeTimeoutMs: readPositiveNumber(env, 'REELS_TRANSCODE_TIMEOUT_MS', 120_000),
    transcodeConcurrency: Math.floor(readPositiveNumber(env, 'REELS_TRANSCODE_CONCURRENCY', 2)),
  };
}

function readPositiveNumber(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${name} must be a positive number, got "${raw}"`);
  }
  return value;
}
