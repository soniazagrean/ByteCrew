import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { BudgetAlertsService } from './budget-alerts.service';
import { AnalyticsService } from './analytics.service';
import { BudgetController } from './budget.controller';
import { BudgetService } from './budget.service';
import { BudgetExportService } from './export.service';
import { ExpensesService } from './expenses.service';

@Module({
  imports: [NotificationsModule],
  controllers: [BudgetController],
  providers: [BudgetService, ExpensesService, BudgetExportService, BudgetAlertsService, AnalyticsService],
})
export class BudgetModule {}
