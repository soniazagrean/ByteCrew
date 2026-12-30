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
} from '@nestjs/common';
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
