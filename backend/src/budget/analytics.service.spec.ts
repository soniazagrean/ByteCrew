import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  const prisma = { expense: { groupBy: jest.fn() } };
  const service = new AnalyticsService(prisma as unknown as PrismaService);
  const dec = (v: string) => new Prisma.Decimal(v);

  beforeEach(() => jest.resetAllMocks());

  it('groups a month by category, biggest first, for the current user only', async () => {
    prisma.expense.groupBy.mockResolvedValue([
      { category: 'Transport', _sum: { amount: dec('10') }, _count: { _all: 2 } },
      { category: 'Food', _sum: { amount: dec('45.5') }, _count: { _all: 3 } },
    ]);

    expect(await service.byCategory('user-a', { month: 12, year: 2026 })).toEqual([
      { category: 'Food', total: '45.50', count: 3 },
      { category: 'Transport', total: '10.00', count: 2 },
    ]);
    expect(prisma.expense.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['category'],
        where: {
          userId: 'user-a',
          date: { gte: new Date('2026-12-01T00:00:00.000Z'), lt: new Date('2027-01-01T00:00:00.000Z') },
        },
      }),
    );
  });

  it('returns all 12 months of a year, zero-filled', async () => {
    prisma.expense.groupBy.mockResolvedValue([
      { date: new Date('2026-03-02'), _sum: { amount: dec('10.10') }, _count: { _all: 1 } },
      { date: new Date('2026-03-20'), _sum: { amount: dec('0.20') }, _count: { _all: 2 } },
    ]);

    const months = await service.byMonth('user-a', 2026);

    expect(months).toHaveLength(12);
    expect(months[2]).toEqual({ year: 2026, month: 3, total: '10.30', count: 3 });
    expect(months[0]).toEqual({ year: 2026, month: 1, total: '0.00', count: 0 });
  });

  it('returns every day of the month, zero-filled', async () => {
    prisma.expense.groupBy.mockResolvedValue([{ date: new Date('2026-02-03'), _sum: { amount: dec('7') } }]);

    const days = await service.dailyTotals('user-a', { month: 2, year: 2026 });

    expect(days).toHaveLength(28);
    expect(days[2]).toEqual({ date: '2026-02-03', total: '7.00' });
    expect(days[0]).toEqual({ date: '2026-02-01', total: '0.00' });
  });
});
