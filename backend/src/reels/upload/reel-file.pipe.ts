import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
  PipeTransform,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { open, rm } from 'fs/promises';
import { extname } from 'path';
import {
  REEL_VIDEO_FIELD,
  ValidatedVideoFile,
  VIDEO_DECLARED_TYPES,
  VIDEO_EXTENSIONS,
  VideoContainer,
  resolveReelUploadLimits,
} from './reel-upload.constants';

const GENERIC_DECLARED_TYPES = new Set(['', 'application/octet-stream']);
const EBML_MAGIC = Buffer.from([0x1a, 0x45, 0xdf, 0xa3]);

export function getVideoContainer(originalName: string | undefined): VideoContainer | null {
  const ext = extname(originalName ?? '').slice(1).toLowerCase();
  return Object.prototype.hasOwnProperty.call(VIDEO_EXTENSIONS, ext) ? VIDEO_EXTENSIONS[ext] : null;
}

export function isDeclaredVideoTypeAcceptable(container: VideoContainer, declaredType: string | undefined): boolean {
  const declared = (declaredType ?? '').split(';')[0].trim().toLowerCase();
  return VIDEO_DECLARED_TYPES[container].includes(declared) || GENERIC_DECLARED_TYPES.has(declared);
}

export function detectContainer(header: Buffer): VideoContainer | null {
  if (header.length >= 12 && header.subarray(4, 8).toString('latin1') === 'ftyp') {
    return header.subarray(8, 12).toString('latin1') === 'qt  ' ? 'mov' : 'mp4';
  }
  if (header.length >= 4 && header.subarray(0, 4).equals(EBML_MAGIC)) {
    return 'webm';
  }
  return null;
}

export function unsupportedVideoType(): UnsupportedMediaTypeException {
  return new UnsupportedMediaTypeException('Only MP4 (.mp4, .m4v), QuickTime (.mov) and WebM (.webm) videos are accepted.');
}

function isCompatible(declared: VideoContainer, detected: VideoContainer): boolean {
  if (declared === 'webm') {
    return detected === 'webm';
  }
  return detected === 'mp4' || detected === 'mov';
}

async function readHeader(path: string): Promise<Buffer> {
  const handle = await open(path, 'r');
  try {
    const buffer = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

@Injectable()
export class ReelFilePipe implements PipeTransform<Express.Multer.File | undefined, Promise<ValidatedVideoFile>> {
  async transform(file: Express.Multer.File | undefined): Promise<ValidatedVideoFile> {
    if (!file) {
      throw new BadRequestException(`A video file is required in the "${REEL_VIDEO_FIELD}" field.`);
    }
    try {
      return await this.validate(file);
    } catch (error) {
      await rm(file.path, { force: true });
      throw error;
    }
  }

  private async validate(file: Express.Multer.File): Promise<ValidatedVideoFile> {
    if (!file.path || file.size === 0) {
      throw new BadRequestException('The uploaded video is empty.');
    }
    if (file.size > resolveReelUploadLimits().maxUploadBytes) {
      throw new PayloadTooLargeException('The uploaded video is too large.');
    }

    const declared = getVideoContainer(file.originalname);
    if (!declared || !isDeclaredVideoTypeAcceptable(declared, file.mimetype)) {
      throw unsupportedVideoType();
    }

    const detected = detectContainer(await readHeader(file.path));
    if (!detected || !isCompatible(declared, detected)) {
      throw new UnsupportedMediaTypeException('The file content is not a valid video of the declared type.');
    }

    return { path: file.path, sizeBytes: file.size, container: detected };
  }
}
