import { BadRequestException, NotFoundException } from '@nestjs/common';
import { EventApprovalStatus, EventType } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EventsService } from './events.service';

describe('EventsService', () => {
  const mockPrisma = {
    event: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  let service: EventsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new EventsService(mockPrisma as unknown as PrismaService);
  });

  it('fetches upcoming hackathons filtered by date range', async () => {
    mockPrisma.event.findMany.mockResolvedValue([]);
    mockPrisma.event.count.mockResolvedValue(0);

    const from = '2027-03-01T00:00:00.000Z';
    const to = '2027-03-31T23:59:59.000Z';

    const result = await service.findUpcoming({
      type: EventType.HACKATHON,
      from,
      to,
      page: 1,
      limit: 10,
    });

    expect(result).toEqual({ items: [], total: 0, page: 1, limit: 10 });
    expect(mockPrisma.event.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            status: EventApprovalStatus.APPROVED,
            type: EventType.HACKATHON,
            startsAt: {
              gte: new Date(from),
              lte: new Date(to),
            },
          },
          orderBy: { startsAt: 'asc' },
          skip: 0,
          take: 10,
        }),
    );
  });

  it('clamps past `from` dates to current time so only upcoming events are returned', async () => {
    mockPrisma.event.findMany.mockResolvedValue([]);
    mockPrisma.event.count.mockResolvedValue(0);

    const before = Date.now();
    await service.findUpcoming({ from: '2020-01-01T00:00:00.000Z' });

    const callArg = mockPrisma.event.findMany.mock.calls[0][0];
    expect(callArg.where.startsAt.gte.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('throws BadRequestException when `to` precedes `from`', async () => {
    await expect(
        service.findUpcoming({
          from: '2027-05-10T00:00:00.000Z',
          to: '2027-05-01T00:00:00.000Z',
        }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when event does not exist', async () => {
    mockPrisma.event.findUnique.mockResolvedValue(null);
    await expect(service.findOne('missing-id')).rejects.toThrow(
        NotFoundException,
    );
  });
});
