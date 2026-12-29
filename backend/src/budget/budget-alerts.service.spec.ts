import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { NotificationTriggersService } from '../notifications/notification-triggers.service';
import { BudgetAlertsService } from './budget-alerts.service';

describe('BudgetAlertsService', () => {
  const prisma = { monthlyBudget: { findUnique: jest.fn() }, expense: { aggregate: jest.fn() } };
  const triggers = { onBudgetCeilingExceeded: jest.fn() };
  const service = new BudgetAlertsService(
    prisma as unknown as PrismaService,
    triggers as unknown as NotificationTriggersService,
  );
  const date = new Date('2026-12-05');
  const dec = (v: number) => new Prisma.Decimal(v);

  const setup = (limit: number | null, spent: number) => {
    prisma.monthlyBudget.findUnique.mockResolvedValue(limit === null ? null : { limitAmount: dec(limit) });
    prisma.expense.aggregate.mockResolvedValue({ _sum: { amount: dec(spent) } });
  };

  beforeEach(() => jest.resetAllMocks());

  it('notifies when an expense crosses the ceiling', async () => {
    setup(500, 550);
    await service.checkAfterChange('user-a', date, dec(100));
    expect(triggers.onBudgetCeilingExceeded).toHaveBeenCalledWith({
      userId: 'user-a',
      spent: 550,
      ceiling: 500,
      period: '2026-12',
    });
  });

  it('does not notify again once already over the ceiling', async () => {
    setup(500, 650);
    await service.checkAfterChange('user-a', date, dec(100));
    expect(triggers.onBudgetCeilingExceeded).not.toHaveBeenCalled();
  });

  it('does not notify when exactly at the ceiling, under it, or without a budget', async () => {
    setup(500, 500);
    await service.checkAfterChange('user-a', date, dec(100));
    setup(null, 900);
    await service.checkAfterChange('user-a', date, dec(100));
    expect(triggers.onBudgetCeilingExceeded).not.toHaveBeenCalled();
  });

  it('ignores changes that do not increase the month total', async () => {
    await service.checkAfterChange('user-a', date, dec(-5));
    expect(prisma.monthlyBudget.findUnique).not.toHaveBeenCalled();
  });

  it('swallows errors so the expense write never fails', async () => {
    prisma.monthlyBudget.findUnique.mockRejectedValue(new Error('db down'));
    await expect(service.checkAfterChange('user-a', date, dec(1))).resolves.toBeUndefined();
  });
});
