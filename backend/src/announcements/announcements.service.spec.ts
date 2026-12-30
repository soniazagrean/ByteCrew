import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AnnouncementsService } from './announcements.service';

describe('AnnouncementsService', () => {
  let service: AnnouncementsService;

  const prisma = {
    announcement: {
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

    service = new AnnouncementsService(
      prisma as unknown as PrismaService,
    );

    prisma.announcement.findMany.mockResolvedValue([
      announcement,
    ]);

    prisma.announcement.count.mockResolvedValue(30);

    prisma.$transaction.mockImplementation(
      (operations: Promise<unknown>[]) =>
        Promise.all(operations),
    );
  });

  it('uses default pagination', async () => {
    const result = await service.findAll({
      page: 1,
      limit: 10,
    });

    expect(result.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 30,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: false,
    });

    expect(prisma.announcement.findMany)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          where: {},
          skip: 0,
          take: 10,
        }),
      );
  });

  it('calculates the correct offset', async () => {
    await service.findAll({
      page: 3,
      limit: 5,
    });

    expect(prisma.announcement.findMany)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 5,
        }),
      );
  });

  it('calculates total pages using rounding up', async () => {
    prisma.announcement.count.mockResolvedValue(31);

    const result = await service.findAll({
      page: 1,
      limit: 10,
    });

    expect(result.pagination.totalPages).toBe(4);
  });

  it('detects the last page', async () => {
    const result = await service.findAll({
      page: 3,
      limit: 10,
    });

    expect(result.pagination.hasNextPage).toBe(false);
    expect(result.pagination.hasPreviousPage).toBe(true);
  });

  it('searches title and description case-insensitively', async () => {
    await service.findAll({
      page: 1,
      limit: 10,
      keyword: 'Hackathon',
    });

    expect(prisma.announcement.findMany)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            OR: [
              {
                title: {
                  contains: 'Hackathon',
                  mode: 'insensitive',
                },
              },
              {
                description: {
                  contains: 'Hackathon',
                  mode: 'insensitive',
                },
              },
            ],
          },
        }),
      );
  });

  it('filters by faculty case-insensitively', async () => {
    await service.findAll({
      page: 1,
      limit: 10,
      faculty: 'fmi',
    });

    expect(prisma.announcement.findMany)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            faculty: {
              equals: 'fmi',
              mode: 'insensitive',
            },
          },
        }),
      );
  });

  it('filters by minimum publication date', async () => {
    await service.findAll({
      page: 1,
      limit: 10,
      dateFrom: '2026-11-01',
    });

    expect(prisma.announcement.findMany)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            publishedAt: {
              gte: new Date('2026-11-01'),
            },
          },
        }),
      );
  });

  it('filters by maximum publication date', async () => {
    await service.findAll({
      page: 1,
      limit: 10,
      dateTo: '2026-12-02',
    });

    expect(prisma.announcement.findMany)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            publishedAt: {
              lte: new Date('2026-12-02'),
            },
          },
        }),
      );
  });

  it('combines keyword, faculty and date filters', async () => {
    await service.findAll({
      page: 1,
      limit: 10,
      keyword: 'Hackathon',
      faculty: 'FMI',
      dateFrom: '2026-11-01',
      dateTo: '2026-12-02',
    });

    const where = {
      OR: [
        {
          title: {
            contains: 'Hackathon',
            mode: 'insensitive',
          },
        },
        {
          description: {
            contains: 'Hackathon',
            mode: 'insensitive',
          },
        },
      ],
      faculty: {
        equals: 'FMI',
        mode: 'insensitive',
      },
      publishedAt: {
        gte: new Date('2026-11-01'),
        lte: new Date('2026-12-02'),
      },
    };

    expect(prisma.announcement.findMany)
      .toHaveBeenCalledWith(
        expect.objectContaining({ where }),
      );

    expect(prisma.announcement.count)
      .toHaveBeenCalledWith({ where });
  });

  it('rejects reversed date intervals', async () => {
    await expect(
      service.findAll({
        page: 1,
        limit: 10,
        dateFrom: '2026-12-02',
        dateTo: '2026-11-01',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.announcement.findMany)
      .not.toHaveBeenCalled();
  });

  it('handles empty search results', async () => {
    prisma.announcement.findMany.mockResolvedValue([]);
    prisma.announcement.count.mockResolvedValue(0);

    const result = await service.findAll({
      page: 1,
      limit: 10,
    });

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

  it('handles pages outside the available range', async () => {
    prisma.announcement.findMany.mockResolvedValue([]);

    const result = await service.findAll({
      page: 999,
      limit: 10,
    });

    expect(result.data).toEqual([]);
    expect(result.pagination.total).toBe(30);
    expect(result.pagination.hasNextPage).toBe(false);
  });

  it('uses deterministic descending ordering', async () => {
    await service.findAll({
      page: 1,
      limit: 10,
    });

    expect(prisma.announcement.findMany)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [
            { publishedAt: 'desc' },
            { id: 'desc' },
          ],
        }),
      );
  });

  it('serializes publication dates without timestamps', async () => {
    const result = await service.findAll({
      page: 1,
      limit: 10,
    });

    expect(result.data[0].publishedAt)
      .toBe('2026-11-28');
  });

  it('selects only public announcement fields', async () => {
    await service.findAll({
      page: 1,
      limit: 10,
    });

    expect(prisma.announcement.findMany)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          select: {
            id: true,
            title: true,
            description: true,
            url: true,
            faculty: true,
            source: true,
            imageUrl: true,
            publishedAt: true,
          },
        }),
      );
  });

  it('uses a consistent transaction snapshot', async () => {
    await service.findAll({
      page: 1,
      limit: 10,
    });

    expect(prisma.$transaction)
      .toHaveBeenCalledWith(
        expect.any(Array),
        {
          isolationLevel:
            Prisma.TransactionIsolationLevel.RepeatableRead,
        },
      );
  });

  it('marks every announcement as not bookmarked when no user is given', async () => {
    const result = await service.findAll({
      page: 1,
      limit: 10,
    });

    expect(result.data[0].isBookmarked).toBe(false);
  });

  it('loads only the current user bookmark for each announcement', async () => {
    await service.findAll(
      {
        page: 1,
        limit: 10,
      },
      'user-1',
    );

    expect(prisma.announcement.findMany)
      .toHaveBeenCalledWith(
        expect.objectContaining({
          select: expect.objectContaining({
            id: true,
            bookmarks: {
              where: { userId: 'user-1' },
              select: { userId: true },
              take: 1,
            },
          }),
        }),
      );
  });

  it('reports whether the current user bookmarked each announcement', async () => {
    prisma.announcement.findMany.mockResolvedValue([
      { ...announcement, bookmarks: [{ userId: 'user-1' }] },
      { ...announcement, id: 'announcement-2', bookmarks: [] },
    ]);

    const result = await service.findAll(
      {
        page: 1,
        limit: 10,
      },
      'user-1',
    );

    expect(result.data.map((item) => item.isBookmarked)).toEqual([true, false]);
    expect(result.data[0]).not.toHaveProperty('bookmarks');
  });
});
