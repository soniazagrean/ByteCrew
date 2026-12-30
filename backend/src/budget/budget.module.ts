import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OcrService } from '../integrations/ocr/ocr.service';
import { BudgetController } from './budget.controller';
import { BudgetService } from './budget.service';
import { ExpensesService } from './expenses.service';
import { ReceiptOcrService } from './receipt-ocr.service';

@Module({
  imports: [AuthModule],
  controllers: [BudgetController],
  providers: [BudgetService, ExpensesService, ReceiptOcrService, OcrService],
})
export class BudgetModule {}
