import { BadRequestException, PayloadTooLargeException, UnsupportedMediaTypeException } from '@nestjs/common';
import { existsSync } from 'fs';
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { HLS_PLAYLIST, createFixtureDir, removeFixtureDir } from '../../../test/fixtures/video-fixtures';
import { ReelFilePipe } from './reel-file.pipe';

const MP4_HEADER = Buffer.concat([Buffer.from([0, 0, 0, 32]), Buffer.from('ftypisom'), Buffer.alloc(20)]);
const MOV_HEADER = Buffer.concat([Buffer.from([0, 0, 0, 20]), Buffer.from('ftypqt  '), Buffer.alloc(20)]);
const WEBM_HEADER = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(28)]);

describe('ReelFilePipe', () => {
  const pipe = new ReelFilePipe();
  let dir: string;
  let counter = 0;

  async function upload(originalname: string, mimetype: string, content: Buffer | string): Promise<Express.Multer.File> {
    const path = join(dir, `upload-${counter++}`);
    await writeFile(path, content);
    return { originalname, mimetype, path, size: Buffer.byteLength(content), fieldname: 'video' } as Express.Multer.File;
  }

  beforeAll(async () => {
    dir = await createFixtureDir();
  });

  afterAll(async () => {
    await removeFixtureDir(dir);
  });

  describe('accepts', () => {
    it.each([
      ['an MP4', 'clip.mp4', 'video/mp4', MP4_HEADER, 'mp4'],
      ['a QuickTime MOV', 'clip.mov', 'video/quicktime', MOV_HEADER, 'mov'],
      ['an iPhone MOV named .mp4', 'clip.mp4', 'video/mp4', MOV_HEADER, 'mov'],
      ['a WebM', 'clip.webm', 'video/webm', WEBM_HEADER, 'webm'],
      ['a generic declared type', 'clip.webm', 'application/octet-stream', WEBM_HEADER, 'webm'],
    ])('%s', async (_case, name, mimetype, content, container) => {
      const file = await upload(name, mimetype, content);

      await expect(pipe.transform(file)).resolves.toEqual({ path: file.path, sizeBytes: content.length, container });
      expect(existsSync(file.path)).toBe(true);
    });
  });

  it('rejects a missing file with 400', async () => {
    await expect(pipe.transform(undefined)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an empty file with 400 and deletes it', async () => {
    const file = await upload('clip.mp4', 'video/mp4', Buffer.alloc(0));

    await expect(pipe.transform(file)).rejects.toBeInstanceOf(BadRequestException);
    expect(existsSync(file.path)).toBe(false);
  });

  it('rejects an oversized file with 413 and deletes it', async () => {
    const file = { ...(await upload('clip.mp4', 'video/mp4', MP4_HEADER)), size: 101 * 1024 * 1024 };

    await expect(pipe.transform(file)).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(existsSync(file.path)).toBe(false);
  });

  describe('rejects with 415 and deletes the file', () => {
    it.each([
      ['a text file named .mp4', 'clip.mp4', 'video/mp4', 'not a video'],
      ['an HLS playlist named .mp4', 'clip.mp4', 'video/mp4', HLS_PLAYLIST],
      ['a WebM named .mp4', 'clip.mp4', 'video/mp4', WEBM_HEADER],
      ['an unsupported extension', 'clip.avi', 'video/x-msvideo', MP4_HEADER],
      ['a double extension', 'clip.mp4.exe', 'video/mp4', MP4_HEADER],
      ['a declared type that contradicts the extension', 'clip.mp4', 'image/png', MP4_HEADER],
    ])('%s', async (_case, name, mimetype, content) => {
      const file = await upload(name, mimetype, content);

      await expect(pipe.transform(file)).rejects.toBeInstanceOf(UnsupportedMediaTypeException);
      expect(existsSync(file.path)).toBe(false);
    });
  });
});
