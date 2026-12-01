import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { SetBudgetCeilingDto } from './dto/set-budget-ceiling.dto';
import { BudgetPeriodDto } from './dto/budget-period.dto';

@Injectable()
export class BudgetService {
  constructor(private readonly prisma: PrismaService) {}

  async setMonthlyBudget(userId: string, dto: SetBudgetCeilingDto) {
    const limitAmount = new Prisma.Decimal(dto.limitAmount);

    return this.prisma.monthlyBudget.upsert({
      where: {
        userId_year_month: {
          userId,
          year: dto.year,
          month: dto.month,
        },
      },
      create: {
        userId,
        year: dto.year,
        month: dto.month,
        limitAmount,
      },
      update: {
        limitAmount,
      },
    });
  }

  async getMonthlyBudget(userId: string, period: BudgetPeriodDto) {
    const { year, month } = period;

    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));

    const [budget, expenses] = await this.prisma.$transaction([
      this.prisma.monthlyBudget.findUnique({
        where: {
          userId_year_month: {
            userId,
            year,
            month,
          },
        },
      }),

      this.prisma.expense.aggregate({
        where: {
          userId,
          date: {
            gte: start,
            lt: end,
          },
        },
        _sum: {
          amount: true,
        },
      }),
    ]);

    const spent = expenses._sum.amount ?? new Prisma.Decimal(0);
    const limitAmount = budget?.limitAmount ?? null;

    const remaining = limitAmount
      ? limitAmount.minus(spent)
      : null;

    return {
      year,
      month,
      limitAmount: limitAmount?.toFixed(2) ?? null,
      spent: spent.toFixed(2),
      remaining: remaining?.toFixed(2) ?? null,
      exceeded: limitAmount ? spent.greaterThan(limitAmount) : false,
    };
  }
}