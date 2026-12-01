import { Module } from '@nestjs/common';
import { BudgetController } from './budget.controller';
import { BudgetService } from './budget.service';
import { ExpensesService } from './expenses.service';

@Module({
  controllers: [BudgetController],
  providers: [BudgetService, ExpensesService],
})
export class BudgetModule {}