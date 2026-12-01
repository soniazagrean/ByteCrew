import { Prisma } from '@prisma/client';
import { BudgetService } from './budget.service';
import { PrismaService } from '../database/prisma.service';

describe('BudgetService', () => {
  let service: BudgetService;

  const prisma = {
    monthlyBudget: {
      upsert: jest.fn(),
      findUnique: jest.fn(),
    },
    expense: {
      aggregate: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(() => {
    jest.resetAllMocks();

    service = new BudgetService(
      prisma as unknown as PrismaService,
    );

    prisma.$transaction.mockImplementation(
      (operations: Promise<unknown>[]) => Promise.all(operations),
    );
  });

  it('creates or updates the monthly budget for the current user', async () => {
    const dto = {
      month: 12,
      year: 2026,
      limitAmount: 1000,
    };

    await service.setMonthlyBudget('user-a', dto);

    expect(prisma.monthlyBudget.upsert).toHaveBeenCalledWith({
      where: {
        userId_year_month: {
          userId: 'user-a',
          year: 2026,
          month: 12,
        },
      },
      create: {
        userId: 'user-a',
        year: 2026,
        month: 12,
        limitAmount: new Prisma.Decimal(1000),
      },
      update: {
        limitAmount: new Prisma.Decimal(1000),
      },
    });
  });

  it.each([
    [1000, 125.5, '874.50', false],
    [100, 150, '-50.00', true],
    [100, 100, '0.00', false],
    [0, 25, '-25.00', true],
    [0, 0, '0.00', false],
  ])(
    'calculates remaining budget for limit %s and spending %s',
    async (limit, spent, remaining, exceeded) => {
      prisma.monthlyBudget.findUnique.mockResolvedValue({
        limitAmount: new Prisma.Decimal(limit),
      });

      prisma.expense.aggregate.mockResolvedValue({
        _sum: {
          amount: new Prisma.Decimal(spent),
        },
      });

      const result = await service.getMonthlyBudget(
        'user-a',
        { month: 12, year: 2026 },
      );

      expect(result.remaining).toBe(remaining);
      expect(result.exceeded).toBe(exceeded);
      expect(result.spent).toBe(spent.toFixed(2));
    },
  );

  it('handles a month without a configured budget', async () => {
    prisma.monthlyBudget.findUnique.mockResolvedValue(null);

    prisma.expense.aggregate.mockResolvedValue({
      _sum: {
        amount: new Prisma.Decimal(50),
      },
    });

    const result = await service.getMonthlyBudget(
      'user-a',
      { month: 12, year: 2026 },
    );

    expect(result).toEqual({
      year: 2026,
      month: 12,
      limitAmount: null,
      spent: '50.00',
      remaining: null,
      exceeded: false,
    });
  });

  it('returns zero spending when no expenses exist', async () => {
    prisma.monthlyBudget.findUnique.mockResolvedValue({
      limitAmount: new Prisma.Decimal(1000),
    });

    prisma.expense.aggregate.mockResolvedValue({
      _sum: { amount: null },
    });

    const result = await service.getMonthlyBudget(
      'user-a',
      { month: 12, year: 2026 },
    );

    expect(result.spent).toBe('0.00');
    expect(result.remaining).toBe('1000.00');
  });

  it('aggregates only the current user expenses within the selected month', async () => {
    prisma.monthlyBudget.findUnique.mockResolvedValue(null);

    prisma.expense.aggregate.mockResolvedValue({
      _sum: { amount: null },
    });

    await service.getMonthlyBudget(
      'user-a',
      { month: 12, year: 2026 },
    );

    expect(prisma.expense.aggregate).toHaveBeenCalledWith({
      where: {
        userId: 'user-a',
        date: {
          gte: new Date('2026-12-01T00:00:00.000Z'),
          lt: new Date('2027-01-01T00:00:00.000Z'),
        },
      },
      _sum: {
        amount: true,
      },
    });
  });
});