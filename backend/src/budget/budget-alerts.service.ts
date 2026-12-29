import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { NotificationTriggersService } from '../notifications/notification-triggers.service';
import { monthRange } from './month-range';

@Injectable()
export class BudgetAlertsService {
  private readonly logger = new Logger(BudgetAlertsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly triggers: NotificationTriggersService,
  ) {}

  /**
   * Call after an expense was added/changed. `delta` is how much the month's
   * total grew. Notifies only on the write that crosses the ceiling, so
   * further expenses over the limit do not spam the user.
   * Never throws: a failed alert must not fail the expense write.
   */
  async checkAfterChange(userId: string, date: Date, delta: Prisma.Decimal): Promise<void> {
    if (delta.lessThanOrEqualTo(0)) return;

    try {
      const year = date.getUTCFullYear();
      const month = date.getUTCMonth() + 1;
      const { start, end } = monthRange(year, month);

      const [budget, expenses] = await Promise.all([
        this.prisma.monthlyBudget.findUnique({ where: { userId_year_month: { userId, year, month } } }),
        this.prisma.expense.aggregate({
          where: { userId, date: { gte: start, lt: end } },
          _sum: { amount: true },
        }),
      ]);
      if (!budget) return;

      const spent = expenses._sum.amount ?? new Prisma.Decimal(0);
      const crossed = spent.greaterThan(budget.limitAmount) && spent.minus(delta).lessThanOrEqualTo(budget.limitAmount);
      if (!crossed) return;

      await this.triggers.onBudgetCeilingExceeded({
        userId,
        spent: spent.toNumber(),
        ceiling: budget.limitAmount.toNumber(),
        period: `${year}-${String(month).padStart(2, '0')}`,
      });
    } catch (error) {
      this.logger.error('Failed to check the budget ceiling', error);
    }
  }
}
