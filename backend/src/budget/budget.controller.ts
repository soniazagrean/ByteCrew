import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import {
  AuthUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AnalyticsService } from './analytics.service';
import { BudgetService } from './budget.service';
import { BudgetPeriodDto } from './dto/budget-period.dto';
import { BudgetYearDto } from './dto/budget-year.dto';
import { CreateExpenseDto } from './dto/create-expense.dto';
import { ReceiptOcrResponseDto } from './dto/receipt-ocr-response.dto';
import { SetBudgetCeilingDto } from './dto/set-budget-ceiling.dto';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { ExpensesService } from './expenses.service';
import { BudgetExportService } from './export.service';
import { ReceiptOcrService } from './receipt-ocr.service';

const ALLOWED_RECEIPT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);
const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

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
    private readonly receiptOcrService: ReceiptOcrService,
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

  @Post('expenses/scan-receipt')
  @HttpCode(HttpStatus.OK)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
      required: ['file'],
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_RECEIPT_SIZE_BYTES },
    }),
  )
  scanReceipt(
    @UploadedFile() file: Express.Multer.File,
  ): Promise<ReceiptOcrResponseDto> {
    if (!file) {
      throw new BadRequestException('Receipt image file is required.');
    }
    if (!ALLOWED_RECEIPT_MIMES.has(file.mimetype)) {
      throw new BadRequestException(
        'Only JPEG, PNG, and WebP receipt images are supported.',
      );
    }

    return this.receiptOcrService.scanReceipt(file.buffer);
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
