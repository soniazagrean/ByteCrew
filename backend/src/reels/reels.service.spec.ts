import { ServiceUnavailableException } from '@nestjs/common';
import { Reel } from '@prisma/client';
import { existsSync } from 'fs';
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { createFixtureDir, removeFixtureDir } from '../../test/fixtures/video-fixtures';
import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';
import { ReelsService } from './reels.service';
import { TranscodingService } from './transcoding.service';
import { ValidatedVideoFile } from './upload/reel-upload.constants';

const AUTHOR = 'a1a1a1a1-0000-4000-8000-000000000001';

function reel(overrides: Partial<Reel> = {}): Reel & { _count: { comments: number; likes: number }; likes: { userId: string }[] } {
  return {
    id: 'r0000000-0000-4000-8000-000000000001',
    authorId: AUTHOR,
    caption: 'Hello campus',
    videoKey: 'reel-key',
    durationSeconds: 12.34,
    width: 720,
    height: 1280,
    sizeBytes: 1000,
    originalSizeBytes: 5000,
    status: 'visible',
    reportCount: 0,
    flaggedAt: null,
    createdAt: new Date('2026-11-30T10:00:00Z'),
    updatedAt: new Date('2026-11-30T10:00:00Z'),
    _count: { comments: 3, likes: 2 },
    likes: [],
    ...overrides,
  };
}

describe('ReelsService', () => {
  const prisma = {
    reel: { create: jest.fn(), findMany: jest.fn(), findFirst: jest.fn() },
    user: { findMany: jest.fn().mockResolvedValue([{ id: AUTHOR, email: 'ana.pop@stud.ubbcluj.ro' }]) },
  };
  const storage = {
    uploadVideo: jest.fn(),
    deleteVideo: jest.fn(),
    generateVideoUrl: jest.fn((key: string) => `https://cdn/video/${key}.mp4`),
    generateVideoThumbnailUrl: jest.fn((key: string) => `https://cdn/video/${key}.jpg`),
  };
  const transcoding = { compress: jest.fn() };
  const service = new ReelsService(
    prisma as unknown as PrismaService,
    storage as unknown as StorageService,
    transcoding as unknown as TranscodingService,
  );
  let dir: string;
  let file: ValidatedVideoFile;
  let compressedPath: string;

  beforeAll(async () => {
    dir = await createFixtureDir();
  });

  afterAll(async () => {
    await removeFixtureDir(dir);
  });

  beforeEach(async () => {
    jest.clearAllMocks();
    file = { path: join(dir, 'upload.upload'), sizeBytes: 5000, container: 'mp4' };
    compressedPath = join(dir, 'compressed.mp4');
    await writeFile(file.path, 'original');
    await writeFile(compressedPath, 'compressed');
    transcoding.compress.mockResolvedValue({ path: compressedPath, sizeBytes: 1000, durationSeconds: 12.3456, width: 720, height: 1280 });
    storage.uploadVideo.mockResolvedValue({ public_id: 'reel-key' });
    storage.deleteVideo.mockResolvedValue(undefined);
    prisma.reel.create.mockImplementation(async ({ data }) => reel(data));
  });

  describe('upload', () => {
    it('compresses, stores and saves the reel', async () => {
      const result = await service.upload(AUTHOR, file, 'Hello campus');

      expect(transcoding.compress).toHaveBeenCalledWith(file);
      expect(storage.uploadVideo).toHaveBeenCalledWith(compressedPath, expect.stringMatching(/^[0-9a-f-]{36}\.mp4$/));
      expect(prisma.reel.create).toHaveBeenCalledWith({
        data: {
          authorId: AUTHOR,
          caption: 'Hello campus',
          videoKey: 'reel-key',
          durationSeconds: 12.35,
          width: 720,
          height: 1280,
          sizeBytes: 1000,
          originalSizeBytes: 5000,
        },
        include: { _count: { select: { comments: true, likes: true } }, likes: { where: { userId: AUTHOR }, select: { userId: true } } },
      });
      expect(result).toMatchObject({
        authorId: AUTHOR,
        caption: 'Hello campus',
        videoUrl: 'https://cdn/video/reel-key.mp4',
        thumbnailUrl: 'https://cdn/video/reel-key.jpg',
        width: 720,
        height: 1280,
        authorName: 'ana.pop',
        commentCount: 3,
        likeCount: 2,
        likedByMe: false,
      });
      expect(result).not.toHaveProperty('videoKey');
      expect(result).not.toHaveProperty('reportCount');
    });

    it('deletes the uploaded and the compressed file afterwards', async () => {
      await service.upload(AUTHOR, file);

      expect(existsSync(file.path)).toBe(false);
      expect(existsSync(compressedPath)).toBe(false);
    });

    it('reports 503 when storage fails and saves nothing', async () => {
      storage.uploadVideo.mockRejectedValue(new Error('Must supply api_key'));

      await expect(service.upload(AUTHOR, file)).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(prisma.reel.create).not.toHaveBeenCalled();
      expect(existsSync(compressedPath)).toBe(false);
    });

    it('removes the stored video when the database insert fails', async () => {
      prisma.reel.create.mockRejectedValue(new Error('db down'));

      await expect(service.upload(AUTHOR, file)).rejects.toThrow('db down');
      expect(storage.deleteVideo).toHaveBeenCalledWith('reel-key');
    });
  });

  describe('findOne', () => {
    it('reports 503 when the video URLs cannot be signed', async () => {
      prisma.reel.findFirst.mockResolvedValue(reel());
      storage.generateVideoUrl.mockImplementationOnce(() => {
        throw new Error('Must supply cloud_name');
      });

      await expect(service.findOne('r1', AUTHOR)).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
  });
});
