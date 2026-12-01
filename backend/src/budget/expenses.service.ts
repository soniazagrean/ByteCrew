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

@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, dto: CreateExpenseDto) {
    return this.prisma.expense.create({
      data: {
        userId,
        amount: new Prisma.Decimal(dto.amount),
        category: dto.category.trim(),
        date: new Date(dto.date),
        note: dto.note,
        receiptImageUrl: dto.receiptImageUrl,
      },
    });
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

    try {
      return await this.prisma.expense.update({
        where: { id, userId },
        data,
      });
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