import { BadRequestException } from '@nestjs/common';
import type { Request } from 'express';
import { existsSync, mkdirSync } from 'fs';
import { readFile } from 'fs/promises';
import { PassThrough } from 'stream';
import { REEL_UPLOAD_DIR, ReelUploadStorage, discardReelUploads } from './reel-upload.storage';

function fakeFile(stream: PassThrough): Express.Multer.File {
  return { fieldname: 'video', originalname: 'clip.mp4', mimetype: 'video/mp4', stream } as unknown as Express.Multer.File;
}

function handle(storage: ReelUploadStorage, req: Request, stream: PassThrough) {
  return new Promise<{ error?: unknown; info?: Partial<Express.Multer.File> }>((resolve) => {
    storage._handleFile(req, fakeFile(stream), (error, info) => resolve({ error, info }));
  });
}

describe('ReelUploadStorage', () => {
  const storage = new ReelUploadStorage();

  beforeAll(() => {
    mkdirSync(REEL_UPLOAD_DIR, { recursive: true });
  });

  it('writes the upload under a random name in the temporary folder', async () => {
    const req = {} as Request;
    const stream = new PassThrough();
    const result = handle(storage, req, stream);
    stream.end(Buffer.from('video bytes'));

    const { error, info } = await result;

    expect(error).toBeFalsy();
    expect(info?.path?.startsWith(REEL_UPLOAD_DIR)).toBe(true);
    expect(info?.filename).toMatch(/^[0-9a-f-]{36}\.upload$/);
    expect(info?.size).toBe(11);
    await expect(readFile(info!.path!, 'utf8')).resolves.toBe('video bytes');

    await discardReelUploads(req);
    expect(existsSync(info!.path!)).toBe(false);
  });

  it('closes and deletes a file that is still being written when the request ends', async () => {
    const { readdir } = await import('fs/promises');
    const before = new Set(await readdir(REEL_UPLOAD_DIR));
    const req = {} as Request;
    const stream = new PassThrough();
    let finished = false;
    void handle(storage, req, stream).then(() => (finished = true));
    stream.write(Buffer.alloc(1024, 1));
    await new Promise((resolve) => setTimeout(resolve, 20));
    const created = (await readdir(REEL_UPLOAD_DIR)).filter((name) => !before.has(name) && /^[0-9a-f-]{36}\.upload$/.test(name));
    expect(created).toHaveLength(1);

    await discardReelUploads(req);

    expect(existsSync(`${REEL_UPLOAD_DIR}/${created[0]}`)).toBe(false);
    expect(finished).toBe(false);
  });

  it('refuses to write a file that arrives after the request ended', async () => {
    const req = {} as Request;
    await discardReelUploads(req);
    const stream = new PassThrough();

    const { error } = await handle(storage, req, stream);

    expect(error).toBeInstanceOf(BadRequestException);
  });
});
