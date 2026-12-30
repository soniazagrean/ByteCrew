import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { BudgetPeriodDto } from './dto/budget-period.dto';
import { monthRange } from './month-range';

const money = (value: Prisma.Decimal | null | undefined) =>
  (value ?? new Prisma.Decimal(0)).toFixed(2);

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Spending per category for one month, biggest first. */
  async byCategory(userId: string, { year, month }: BudgetPeriodDto) {
    const { start, end } = monthRange(year, month);
    const rows = await this.prisma.expense.groupBy({
      by: ['category'],
      where: { userId, date: { gte: start, lt: end } },
      _sum: { amount: true },
      _count: { _all: true },
    });

    const zero = new Prisma.Decimal(0);
    return rows
      .sort((a, b) => (b._sum.amount ?? zero).comparedTo(a._sum.amount ?? zero))
      .map((row) => ({
        category: row.category,
        total: money(row._sum.amount),
        count: row._count._all,
      }));
  }

  /** Spending for each of the 12 months of a year (months without expenses are 0). */
  async byMonth(userId: string, year: number) {
    const rows = await this.prisma.expense.groupBy({
      by: ['date'],
      where: {
        userId,
        date: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(year + 1, 0, 1)) },
      },
      _sum: { amount: true },
      _count: { _all: true },
    });

    const totals = Array.from({ length: 12 }, () => ({ sum: new Prisma.Decimal(0), count: 0 }));
    for (const row of rows) {
      const bucket = totals[row.date.getUTCMonth()];
      bucket.sum = bucket.sum.plus(row._sum.amount ?? 0);
      bucket.count += row._count._all;
    }

    return totals.map((bucket, index) => ({
      year,
      month: index + 1,
      total: money(bucket.sum),
      count: bucket.count,
    }));
  }

  /** Spending for every day of a month (days without expenses are 0). */
  async dailyTotals(userId: string, { year, month }: BudgetPeriodDto) {
    const { start, end } = monthRange(year, month);
    const rows = await this.prisma.expense.groupBy({
      by: ['date'],
      where: { userId, date: { gte: start, lt: end } },
      _sum: { amount: true },
    });

    const byDay = new Map(rows.map((row) => [row.date.toISOString().slice(0, 10), row._sum.amount]));
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();

    return Array.from({ length: days }, (_, index) => {
      const date = new Date(Date.UTC(year, month - 1, index + 1)).toISOString().slice(0, 10);
      return { date, total: money(byDay.get(date)) };
    });
  }
}
