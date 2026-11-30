import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { spawn } from 'child_process';
import { randomUUID } from 'crypto';
import { rm, stat } from 'fs/promises';
import { dirname, join } from 'path';
import { FFMPEG_DEMUXERS, ReelUploadLimits, ValidatedVideoFile, resolveReelUploadLimits } from './upload/reel-upload.constants';

export interface VideoProbe {
  durationSeconds: number | null;
  width: number;
  height: number;
  hasAudio: boolean;
}

export interface CompressedVideo {
  path: string;
  sizeBytes: number;
  durationSeconds: number;
  width: number;
  height: number;
}

interface ProcessResult {
  stdout: string;
  stderr: string;
}

class ProcessFailedError extends Error {}
class ProcessStartError extends Error {}

const MAX_CAPTURED_OUTPUT = 64 * 1024;
const PROBE_TIMEOUT_MS = 15_000;
const SCALE_FILTER =
  "scale=w='if(gte(iw,ih),min(1280,iw),min(720,iw))':h='if(gte(iw,ih),min(720,ih),min(1280,ih))'" +
  ':force_original_aspect_ratio=decrease:force_divisible_by=2';

@Injectable()
export class TranscodingService {
  private readonly logger = new Logger(TranscodingService.name);
  private readonly limits: ReelUploadLimits = resolveReelUploadLimits();
  private binaries?: Promise<{ ffmpeg: string; ffprobe: string }>;
  private running = 0;
  private readonly waiting: (() => void)[] = [];

  async compress(input: ValidatedVideoFile): Promise<CompressedVideo> {
    const source = await this.probe(input.path, FFMPEG_DEMUXERS[input.container]);
    this.checkSource(source);

    const output = join(dirname(input.path), `${randomUUID()}.mp4`);
    try {
      await this.withSlot(() => this.transcode(input, output, source.hasAudio));
      const result = await this.probe(output, 'mp4');
      const durationSeconds = result.durationSeconds ?? 0;
      if (durationSeconds > this.limits.maxDurationSeconds + 0.5) {
        throw this.tooLong();
      }
      if (durationSeconds < this.limits.minDurationSeconds) {
        throw this.tooShort();
      }
      const { size } = await stat(output);
      return { path: output, sizeBytes: size, durationSeconds, width: result.width, height: result.height };
    } catch (error) {
      await rm(output, { force: true });
      throw error;
    }
  }

  async probe(path: string, demuxer: string): Promise<VideoProbe> {
    const { ffprobe } = await this.getBinaries();
    let stdout: string;
    try {
      ({ stdout } = await this.run(
        ffprobe,
        ['-v', 'error', '-protocol_whitelist', 'file', '-f', demuxer, '-show_format', '-show_streams', '-of', 'json', '-i', path],
        PROBE_TIMEOUT_MS,
      ));
    } catch (error) {
      if (error instanceof ProcessStartError) {
        throw this.processingUnavailable(error);
      }
      this.logger.warn(`Video probe failed: ${error instanceof Error ? error.message : String(error)}`);
      throw new UnsupportedMediaTypeException('The file is not a readable video.');
    }

    const parsed = JSON.parse(stdout || '{}') as {
      format?: { duration?: string };
      streams?: { codec_type?: string; width?: number; height?: number }[];
    };
    const streams = parsed.streams ?? [];
    const video = streams.find((stream) => stream.codec_type === 'video' && stream.width && stream.height);
    if (!video?.width || !video.height) {
      throw new UnsupportedMediaTypeException('The file does not contain a video track.');
    }
    const duration = Number(parsed.format?.duration);
    return {
      durationSeconds: Number.isFinite(duration) && duration > 0 ? duration : null,
      width: video.width,
      height: video.height,
      hasAudio: streams.some((stream) => stream.codec_type === 'audio'),
    };
  }

  private checkSource(source: VideoProbe): void {
    if (source.durationSeconds !== null && source.durationSeconds > this.limits.maxDurationSeconds + 0.5) {
      throw this.tooLong();
    }
    if (source.durationSeconds !== null && source.durationSeconds < this.limits.minDurationSeconds) {
      throw this.tooShort();
    }
    if (Math.max(source.width, source.height) > this.limits.maxInputDimension) {
      throw new UnprocessableEntityException(
        `The video resolution is too high. The maximum is ${this.limits.maxInputDimension} pixels on the longest side.`,
      );
    }
  }

  private async transcode(input: ValidatedVideoFile, output: string, hasAudio: boolean): Promise<void> {
    const { ffmpeg } = await this.getBinaries();
    const args = [
      '-hide_banner',
      '-nostdin',
      '-v',
      'error',
      '-protocol_whitelist',
      'file',
      '-f',
      FFMPEG_DEMUXERS[input.container],
      '-i',
      input.path,
      '-t',
      String(this.limits.maxDurationSeconds + 1),
      '-map',
      '0:v:0',
      ...(hasAudio ? ['-map', '0:a:0', '-c:a', 'aac', '-b:a', '128k', '-ac', '2'] : ['-an']),
      '-vf',
      SCALE_FILTER,
      '-fpsmax',
      '30',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '28',
      '-maxrate',
      '2500k',
      '-bufsize',
      '5000k',
      '-pix_fmt',
      'yuv420p',
      '-movflags',
      '+faststart',
      '-map_metadata',
      '-1',
      '-map_chapters',
      '-1',
      '-sn',
      '-dn',
      '-f',
      'mp4',
      '-y',
      output,
    ];

    try {
      await this.run(ffmpeg, args, this.limits.transcodeTimeoutMs);
    } catch (error) {
      if (error instanceof ProcessStartError) {
        throw this.processingUnavailable(error);
      }
      this.logger.warn(`Video transcoding failed: ${error instanceof Error ? error.message : String(error)}`);
      throw new UnprocessableEntityException('The video could not be processed. Please try another file.');
    }
  }

  private run(command: string, args: string[], timeoutMs: number): Promise<ProcessResult> {
    return new Promise((resolve, reject) => {
      const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
      let stdout = '';
      let stderr = '';
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        child.kill('SIGKILL');
      }, timeoutMs);

      child.stdout.on('data', (chunk: Buffer) => {
        if (stdout.length < MAX_CAPTURED_OUTPUT) stdout += chunk.toString();
      });
      child.stderr.on('data', (chunk: Buffer) => {
        if (stderr.length < MAX_CAPTURED_OUTPUT) stderr += chunk.toString();
      });
      child.on('error', (error) => {
        clearTimeout(timer);
        reject(new ProcessStartError(`could not start ${command}: ${error.message}`));
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (timedOut) {
          reject(new ProcessFailedError(`timed out after ${timeoutMs}ms`));
        } else if (code !== 0) {
          reject(new ProcessFailedError(`exited with code ${code}: ${stderr.trim().slice(0, 500)}`));
        } else {
          resolve({ stdout, stderr });
        }
      });
    });
  }

  private async withSlot<T>(task: () => Promise<T>): Promise<T> {
    if (this.running >= this.limits.transcodeConcurrency) {
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
    this.running++;
    try {
      return await task();
    } finally {
      this.running--;
      this.waiting.shift()?.();
    }
  }

  private getBinaries(): Promise<{ ffmpeg: string; ffprobe: string }> {
    if (!this.binaries) {
      this.binaries = resolveBinaries().catch((error: unknown) => {
        this.binaries = undefined;
        throw this.processingUnavailable(error instanceof Error ? error : new Error(String(error)));
      });
    }
    return this.binaries;
  }

  private processingUnavailable(error: Error): ServiceUnavailableException {
    this.logger.error(`Video processing is unavailable: ${error.message}`);
    return new ServiceUnavailableException('Video processing is temporarily unavailable. Please try again later.');
  }

  private tooLong(): UnprocessableEntityException {
    return new UnprocessableEntityException(`Videos can be at most ${this.limits.maxDurationSeconds} seconds long.`);
  }

  private tooShort(): UnprocessableEntityException {
    return new UnprocessableEntityException(`Videos must be at least ${this.limits.minDurationSeconds} second long.`);
  }
}

async function resolveBinaries(): Promise<{ ffmpeg: string; ffprobe: string }> {
  const ffmpeg = process.env.FFMPEG_PATH?.trim() || bundledPath(await import('ffmpeg-static'));
  const ffprobe = process.env.FFPROBE_PATH?.trim() || (await import('@ffprobe-installer/ffprobe')).path;
  if (!ffmpeg) {
    throw new Error('No ffmpeg binary is available for this platform. Set FFMPEG_PATH.');
  }
  return { ffmpeg, ffprobe };
}

function bundledPath(module: unknown): string | null {
  if (typeof module === 'string') {
    return module;
  }
  const value = (module as { default?: unknown } | null)?.default;
  return typeof value === 'string' ? value : null;
}
