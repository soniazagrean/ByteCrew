import { OcrService } from '../integrations/ocr/ocr.service';
import { ReceiptOcrService } from './receipt-ocr.service';

describe('ReceiptOcrService', () => {
  let ocrService: { extractText: jest.Mock };
  let service: ReceiptOcrService;

  beforeEach(() => {
    ocrService = { extractText: jest.fn() };
    service = new ReceiptOcrService(ocrService as unknown as OcrService);
  });

  it('extracts total amount and EU date from a Romanian receipt', async () => {
    ocrService.extractText.mockResolvedValue(
      [
        'CARREFOUR ROMANIA SA',
        'LAPTE 12,50',
        'PAINE 5,00',
        'TOTAL DE PLATA 17,50 LEI',
        'DATA: 30.12.2026 14:22',
      ].join('\n'),
    );

    const result = await service.scanReceipt(Buffer.from('img'));

    expect(result.totalAmount).toBe(17.5);
    expect(result.date).toBe('2026-12-30');
    expect(result.rawText).toContain('TOTAL DE PLATA 17,50 LEI');
  });

  it('extracts ISO date and falls back to largest amount when no TOTAL keyword exists', async () => {
    ocrService.extractText.mockResolvedValue(
      ['Item A 10.00', 'Item B 25.99', '2026-11-05'].join('\n'),
    );

    const result = await service.scanReceipt(Buffer.from('img'));

    expect(result.totalAmount).toBe(25.99);
    expect(result.date).toBe('2026-11-05');
  });

  it('returns nulls when text has no valid amount or date', async () => {
    ocrService.extractText.mockResolvedValue('BON ILIZIBIL');

    const result = await service.scanReceipt(Buffer.from('img'));

    expect(result).toEqual({
      totalAmount: null,
      date: null,
      rawText: 'BON ILIZIBIL',
    });
  });
});
