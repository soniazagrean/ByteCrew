import { Expense, Prisma } from '@prisma/client';
import { BudgetExportService } from './export.service';

const expense = (amount: string, category: string, note: string | null) =>
  ({
    date: new Date('2026-12-03T00:00:00.000Z'),
    amount: new Prisma.Decimal(amount),
    category,
    note,
    receiptImageUrl: null,
  }) as Expense;

describe('BudgetExportService', () => {
  const service = new BudgetExportService();
  const lines = (expenses: Expense[]) => service.toCsv(expenses).toString('utf8').slice(1).split('\r\n');

  it('writes one row per expense and an exact total', () => {
    expect(lines([expense('0.1', 'Mâncare', 'Cafea'), expense('0.2', 'Transport', null)])).toEqual([
      'Data;Categorie;Sumă (RON);Notiță;Bon',
      '2026-12-03;Mâncare;0,10;Cafea;',
      '2026-12-03;Transport;0,20;;',
      'Total;;0,30;;',
      '',
    ]);
  });

  it('escapes separators and neutralizes formulas', () => {
    expect(lines([expense('1', '=SUM(A1)', 'pâine; "lapte"')])[1]).toBe(
      `2026-12-03;'=SUM(A1);1,00;"pâine; ""lapte""";`,
    );
  });

  it('starts with a UTF-8 BOM and handles an empty month', () => {
    expect(service.toCsv([]).subarray(0, 3)).toEqual(Buffer.from([0xef, 0xbb, 0xbf]));
    expect(lines([])[1]).toBe('Total;;0,00;;');
  });
});
