import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AnnouncementBookmarksService } from './bookmarks.service';

describe('AnnouncementBookmarksService', () => {
  let service: AnnouncementBookmarksService;

  const prisma = {
    announcement: {
      findUnique: jest.fn(),
    },
    announcementBookmark: {
      upsert: jest.fn(),
      deleteMany: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const announcement = {
    id: 'announcement-1',
    title: 'Hermes Hackathon 2026',
    description: 'Programming competition',
    url: 'https://example.com/hackathon/',
    faculty: 'FMI',
    source: 'ubb-fmi-students',
    imageUrl: null,
    publishedAt: new Date('2026-11-28T00:00:00.000Z'),
  };

  beforeEach(() => {
    jest.resetAllMocks();

    service = new AnnouncementBookmarksService(prisma as unknown as PrismaService);

    prisma.$transaction.mockImplementation((operations: Promise<unknown>[]) => Promise.all(operations));
  });

  describe('add', () => {
    it('saves the bookmark once, even when added twice', async () => {
      prisma.announcement.findUnique.mockResolvedValue({ id: 'announcement-1' });

      await expect(service.add('user-1', 'announcement-1'))
        .resolves.toEqual({ announcementId: 'announcement-1', bookmarked: true });

      expect(prisma.announcementBookmark.upsert).toHaveBeenCalledWith({
        where: {
          userId_announcementId: { userId: 'user-1', announcementId: 'announcement-1' },
        },
        create: { userId: 'user-1', announcementId: 'announcement-1' },
        update: {},
      });
    });

    it('rejects announcements that do not exist', async () => {
      prisma.announcement.findUnique.mockResolvedValue(null);

      await expect(service.add('user-1', 'missing')).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.announcementBookmark.upsert).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('deletes only the current user bookmark and succeeds when none exists', async () => {
      prisma.announcementBookmark.deleteMany.mockResolvedValue({ count: 0 });

      await expect(service.remove('user-1', 'announcement-1'))
        .resolves.toEqual({ announcementId: 'announcement-1', bookmarked: false });

      expect(prisma.announcementBookmark.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', announcementId: 'announcement-1' },
      });
    });
  });

  describe('list', () => {
    it('returns the user bookmarks newest first, paginated', async () => {
      prisma.announcementBookmark.findMany.mockResolvedValue([{ announcement }]);
      prisma.announcementBookmark.count.mockResolvedValue(11);

      const result = await service.list('user-1', { page: 2, limit: 5 });

      expect(prisma.announcementBookmark.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-1' },
          orderBy: [{ createdAt: 'desc' }, { announcementId: 'desc' }],
          skip: 5,
          take: 5,
        }),
      );
      expect(prisma.announcementBookmark.count).toHaveBeenCalledWith({ where: { userId: 'user-1' } });
      expect(result).toEqual({
        data: [
          {
            id: 'announcement-1',
            title: 'Hermes Hackathon 2026',
            description: 'Programming competition',
            url: 'https://example.com/hackathon/',
            faculty: 'FMI',
            source: 'ubb-fmi-students',
            imageUrl: null,
            publishedAt: '2026-11-28',
            isBookmarked: true,
          },
        ],
        pagination: {
          page: 2,
          limit: 5,
          total: 11,
          totalPages: 3,
          hasNextPage: true,
          hasPreviousPage: true,
        },
      });
    });

    it('handles a user without bookmarks', async () => {
      prisma.announcementBookmark.findMany.mockResolvedValue([]);
      prisma.announcementBookmark.count.mockResolvedValue(0);

      const result = await service.list('user-1', { page: 1, limit: 10 });

      expect(result.data).toEqual([]);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });
  });
});
