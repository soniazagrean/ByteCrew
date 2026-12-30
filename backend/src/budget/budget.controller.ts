import {
  Controller,
  Get,
  Post,
  Patch,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  CurrentUser,
  AuthUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BudgetService } from './budget.service';
import { ExpensesService } from './expenses.service';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { SetBudgetCeilingDto } from './dto/set-budget-ceiling.dto';
import { BudgetPeriodDto } from './dto/budget-period.dto';
import { BudgetExportService } from './export.service';
import { BudgetYearDto } from './dto/budget-year.dto';
import { AnalyticsService } from './analytics.service';

@ApiTags('Budget')
@ApiBearerAuth()
@Controller('budget')
@UseGuards(JwtAuthGuard)
@UsePipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }),
)
export class BudgetController {
  constructor(
    private readonly budgetService: BudgetService,
    private readonly expensesService: ExpensesService,
    private readonly exportService: BudgetExportService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  @Post('expenses')
  createExpense(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateExpenseDto,
  ) {
    return this.expensesService.create(user.id, dto);
  }

  @Get('expenses')
  getExpenses(
    @CurrentUser() user: AuthUser,
    @Query() period: BudgetPeriodDto,
  ) {
    return this.expensesService.findAll(user.id, period);
  }

  @Patch('expenses/:id')
  updateExpense(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateExpenseDto,
  ) {
    return this.expensesService.update(user.id, id, dto);
  }

  @Delete('expenses/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteExpense(
    @CurrentUser() user: AuthUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    await this.expensesService.remove(user.id, id);
  }

  @Put('monthly')
  setMonthlyBudget(
    @CurrentUser() user: AuthUser,
    @Body() dto: SetBudgetCeilingDto,
  ) {
    return this.budgetService.setMonthlyBudget(user.id, dto);
  }

  @Get('monthly')
  getMonthlyBudget(
    @CurrentUser() user: AuthUser,
    @Query() period: BudgetPeriodDto,
  ) {
    return this.budgetService.getMonthlyBudget(user.id, period);
  }

  @Get('export')
  async exportExpenses(
    @CurrentUser() user: AuthUser,
    @Query() period: BudgetPeriodDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    // findAll is newest-first; a spreadsheet reads better oldest-first.
    const expenses = (await this.expensesService.findAll(user.id, period)).reverse();
    const month = String(period.month).padStart(2, '0');

    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="cheltuieli-${period.year}-${month}.csv"`,
    });
    return new StreamableFile(this.exportService.toCsv(expenses));
  }

  @Get('analytics/by-category')
  getSpendingByCategory(
    @CurrentUser() user: AuthUser,
    @Query() period: BudgetPeriodDto,
  ) {
    return this.analyticsService.byCategory(user.id, period);
  }

  @Get('analytics/by-month')
  getSpendingByMonth(
    @CurrentUser() user: AuthUser,
    @Query() { year }: BudgetYearDto,
  ) {
    return this.analyticsService.byMonth(user.id, year);
  }

  @Get('analytics/daily')
  getDailyTotals(
    @CurrentUser() user: AuthUser,
    @Query() period: BudgetPeriodDto,
  ) {
    return this.analyticsService.dailyTotals(user.id, period);
  }
}
