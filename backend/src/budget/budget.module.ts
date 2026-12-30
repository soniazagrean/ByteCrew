import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OcrService } from '../integrations/ocr/ocr.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AnalyticsService } from './analytics.service';
import { BudgetAlertsService } from './budget-alerts.service';
import { BudgetController } from './budget.controller';
import { BudgetService } from './budget.service';
import { ExpensesService } from './expenses.service';
import { BudgetExportService } from './export.service';
import { ReceiptOcrService } from './receipt-ocr.service';

@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [BudgetController],
  providers: [
    BudgetService,
    ExpensesService,
    ReceiptOcrService,
    OcrService,
    BudgetExportService,
    BudgetAlertsService,
    AnalyticsService,
  ],
})
export class BudgetModule {}
