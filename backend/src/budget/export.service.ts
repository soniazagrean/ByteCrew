import { Injectable } from '@nestjs/common';
import { Expense, Prisma } from '@prisma/client';
import { csvFile, csvLine } from '../common/utils/csv';

// Exact decimal -> "12,50" (formatNumber would drop the trailing zero).
const money = (value: Prisma.Decimal) => value.toFixed(2).replace('.', ',');

@Injectable()
export class BudgetExportService {
  toCsv(expenses: Expense[]): Buffer {
    const total = expenses.reduce((sum, e) => sum.plus(e.amount), new Prisma.Decimal(0));

    return csvFile([
      csvLine(['Data', 'Categorie', 'Sumă (RON)', 'Notiță', 'Bon']),
      ...expenses.map((e) =>
        csvLine([e.date.toISOString().slice(0, 10), e.category, money(e.amount), e.note, e.receiptImageUrl]),
      ),
      csvLine(['Total', '', money(total), '', '']),
    ]);
  }
}
