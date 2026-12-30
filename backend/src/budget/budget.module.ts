import { Module } from '@nestjs/common';
import { AnalyticsService } from './analytics.service';
import { BudgetController } from './budget.controller';
import { BudgetService } from './budget.service';
import { ExpensesService } from './expenses.service';

@Module({
  controllers: [BudgetController],
  providers: [BudgetService, ExpensesService, AnalyticsService],
})
export class BudgetModule {}
