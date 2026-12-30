import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { BudgetPeriodDto } from './dto/budget-period.dto';
import { BudgetAlertsService } from './budget-alerts.service';

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: BudgetAlertsService,
  ) {}

  async create(userId: string, dto: CreateExpenseDto) {
    const expense = await this.prisma.expense.create({
      data: {
        userId,
        amount: new Prisma.Decimal(dto.amount),
        category: dto.category.trim(),
        date: new Date(dto.date),
        note: dto.note,
        receiptImageUrl: dto.receiptImageUrl,
      },
    });

    await this.alerts.checkAfterChange(userId, expense.date, expense.amount);
    return expense;
  }

  async findAll(userId: string, period: BudgetPeriodDto) {
    const start = new Date(Date.UTC(period.year, period.month - 1, 1));
    const end = new Date(Date.UTC(period.year, period.month, 1));

    return this.prisma.expense.findMany({
      where: {
        userId,
        date: {
          gte: start,
          lt: end,
        },
      },
      orderBy: [
        { date: 'desc' },
        { createdAt: 'desc' },
      ],
    });
  }

  async update(userId: string, id: string, dto: UpdateExpenseDto) {
    const data: Prisma.ExpenseUpdateInput = {};

    if (
      dto.amount === null ||
      dto.category === null ||
      dto.date === null
    ) {
      throw new BadRequestException(
        'Required expense fields cannot be null.',
      );
    }

    if (dto.amount !== undefined) {
      data.amount = new Prisma.Decimal(dto.amount);
    }

    if (dto.category !== undefined) {
      data.category = dto.category.trim();
    }

    if (dto.date !== undefined) {
      data.date = new Date(dto.date);
    }

    if (dto.note !== undefined) {
      data.note = dto.note;
    }

    if (dto.receiptImageUrl !== undefined) {
      data.receiptImageUrl = dto.receiptImageUrl;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('No fields provided for update.');
    }

    const before =
      dto.amount !== undefined || dto.date !== undefined
        ? await this.prisma.expense.findFirst({
            where: { id, userId },
            select: { amount: true, date: true },
          })
        : null;

    try {
      const expense = await this.prisma.expense.update({
        where: { id, userId },
        data,
      });

      if (before) {
        const sameMonth =
          before.date.getUTCFullYear() === expense.date.getUTCFullYear() &&
          before.date.getUTCMonth() === expense.date.getUTCMonth();
        // Moving to another month adds the whole amount there.
        const delta = sameMonth ? expense.amount.minus(before.amount) : expense.amount;
        await this.alerts.checkAfterChange(userId, expense.date, delta);
      }

      return expense;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Expense not found.');
      }

      throw error;
    }
  }

  async remove(userId: string, id: string) {
    const result = await this.prisma.expense.deleteMany({
      where: { id, userId },
    });

    if (result.count === 0) {
      throw new NotFoundException('Expense not found.');
    }
  }
}