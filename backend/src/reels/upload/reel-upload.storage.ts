import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import type { Request } from 'express';
import { WriteStream, createWriteStream } from 'fs';
import { rm } from 'fs/promises';
import type { StorageEngine } from 'multer';
import { tmpdir } from 'os';
import { basename, join } from 'path';

export const REEL_UPLOAD_DIR = join(tmpdir(), 'student-hub-reels');

const UPLOAD_STATE = Symbol('reelUploadState');

interface UploadState {
  closed: boolean;
  files: { path: string; stream: WriteStream }[];
}

type TrackedRequest = Request & { [UPLOAD_STATE]?: UploadState };

function stateOf(req: Request): UploadState {
  const tracked = req as TrackedRequest;
  tracked[UPLOAD_STATE] ??= { closed: false, files: [] };
  return tracked[UPLOAD_STATE];
}

export class ReelUploadStorage implements StorageEngine {
  _handleFile(
    req: Request,
    file: Express.Multer.File,
    callback: (error?: unknown, info?: Partial<Express.Multer.File>) => void,
  ): void {
    const state = stateOf(req);
    if (state.closed) {
      file.stream.resume();
      callback(new BadRequestException('The upload was cancelled.'));
      return;
    }

    const path = join(REEL_UPLOAD_DIR, `${randomUUID()}.upload`);
    const stream = createWriteStream(path, { flags: 'wx', mode: 0o600 });
    state.files.push({ path, stream });
    stream.on('error', (error) => callback(error));
    stream.on('finish', () =>
      callback(null, { destination: REEL_UPLOAD_DIR, filename: basename(path), path, size: stream.bytesWritten }),
    );
    file.stream.pipe(stream);
  }

  _removeFile(_req: Request, file: Express.Multer.File, callback: (error: Error | null) => void): void {
    rm(file.path, { force: true }).then(
      () => callback(null),
      (error: Error) => callback(error),
    );
  }
}

export async function discardReelUploads(req: Request): Promise<void> {
  const state = stateOf(req);
  state.closed = true;
  const files = state.files.splice(0);
  await Promise.all(
    files.map(async ({ path, stream }) => {
      if (!stream.closed) {
        await new Promise<void>((resolve) => {
          stream.once('close', () => resolve());
          stream.destroy();
        });
      }
      await rm(path, { force: true });
    }),
  );
}
