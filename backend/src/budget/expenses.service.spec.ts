import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ExpensesService } from './expenses.service';
import { PrismaService } from '../database/prisma.service';
import { BudgetAlertsService } from './budget-alerts.service';
import { UpdateExpenseDto } from './dto/update-expense.dto';

describe('ExpensesService', () => {
  let service: ExpensesService;

  const prisma = {
    expense: {
      create: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const alerts = { checkAfterChange: jest.fn() };

  beforeEach(() => {
    jest.resetAllMocks();

    alerts.checkAfterChange.mockResolvedValue(undefined);
    service = new ExpensesService(
      prisma as unknown as PrismaService,
      alerts as unknown as BudgetAlertsService,
    );
  });

  it('creates an expense owned by the authenticated user', async () => {
    const created = { date: new Date('2026-12-01'), amount: new Prisma.Decimal(25.5) };
    prisma.expense.create.mockResolvedValue(created);

    await service.create('user-a', {
      amount: 25.5,
      category: ' Food ',
      date: '2026-12-01',
      note: 'Lunch',
    });

    expect(prisma.expense.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-a',
        amount: new Prisma.Decimal(25.5),
        category: 'Food',
        date: new Date('2026-12-01'),
        note: 'Lunch',
        receiptImageUrl: undefined,
      },
    });
    expect(alerts.checkAfterChange).toHaveBeenCalledWith('user-a', created.date, created.amount);
  });

  it('lists only expenses belonging to the current user and month', async () => {
    prisma.expense.findMany.mockResolvedValue([]);

    await service.findAll('user-a', {
      month: 12,
      year: 2026,
    });

    expect(prisma.expense.findMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-a',
        date: {
          gte: new Date('2026-12-01T00:00:00.000Z'),
          lt: new Date('2027-01-01T00:00:00.000Z'),
        },
      },
      orderBy: [
        { date: 'desc' },
        { createdAt: 'desc' },
      ],
    });
  });

  it('updates only the provided fields of an owned expense', async () => {
    const date = new Date('2026-12-01');
    prisma.expense.findFirst.mockResolvedValue({ amount: new Prisma.Decimal(20), date });
    prisma.expense.update.mockResolvedValue({ amount: new Prisma.Decimal(50), date });

    await service.update('user-a', 'expense-1', {
      amount: 50,
    });

    expect(prisma.expense.update).toHaveBeenCalledWith({
      where: {
        id: 'expense-1',
        userId: 'user-a',
      },
      data: {
        amount: new Prisma.Decimal(50),
      },
    });
    // Only the +30 growth counts towards the ceiling.
    expect(alerts.checkAfterChange).toHaveBeenCalledWith('user-a', date, new Prisma.Decimal(30));
  });

  it('rejects empty updates', async () => {
    await expect(
      service.update('user-a', 'expense-1', {}),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(prisma.expense.update).not.toHaveBeenCalled();
  });

  it.each(['amount', 'category', 'date'])(
    'rejects null values for required field %s',
    async (field) => {
      const dto = {
        [field]: null,
      } as unknown as UpdateExpenseDto;

      await expect(
        service.update('user-a', 'expense-1', dto),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(prisma.expense.update).not.toHaveBeenCalled();
    },
  );

  it('returns 404 when an owned expense cannot be found', async () => {
    prisma.expense.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError(
        'Record not found',
        {
          code: 'P2025',
          clientVersion: '5.22.0',
        },
      ),
    );

    await expect(
      service.update('user-b', 'expense-1', {
        amount: 1,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('deletes an expense belonging to the current user', async () => {
    prisma.expense.deleteMany.mockResolvedValue({
      count: 1,
    });

    await service.remove('user-a', 'expense-1');

    expect(prisma.expense.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'expense-1',
        userId: 'user-a',
      },
    });
  });

  it('returns 404 when deleting a missing or unowned expense', async () => {
    prisma.expense.deleteMany.mockResolvedValue({
      count: 0,
    });

    await expect(
      service.remove('user-b', 'expense-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});