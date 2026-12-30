import { Injectable } from '@nestjs/common';
import { OcrService } from '../integrations/ocr/ocr.service';
import { ReceiptOcrResponseDto } from './dto/receipt-ocr-response.dto';

@Injectable()
export class ReceiptOcrService {
  constructor(private readonly ocrService: OcrService) {}

  async scanReceipt(imageBuffer: Buffer): Promise<ReceiptOcrResponseDto> {
    const rawText = await this.ocrService.extractText(imageBuffer);

    return {
      totalAmount: this.extractTotalAmount(rawText),
      date: this.extractDate(rawText),
      rawText,
    };
  }

  extractTotalAmount(text: string): number | null {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const totalKeywordRegex = /\b(total|suma|de\s*plata|amount\s*due|grand\s*total)\b/i;
    const amountRegex = /(\d{1,6}(?:[.,]\d{2}))/g;

    for (let i = lines.length - 1; i >= 0; i--) {
      if (totalKeywordRegex.test(lines[i])) {
        const matches = [...lines[i].matchAll(amountRegex)];
        if (matches.length > 0) {
          const raw = matches[matches.length - 1][1].replace(',', '.');
          const parsed = Number.parseFloat(raw);
          if (Number.isFinite(parsed) && parsed > 0) {
            return parsed;
          }
        }
      }
    }

    // Fallback: cel mai mare numar cu 2 zecimale din text
    const allAmounts = [...text.matchAll(amountRegex)]
      .map((m) => Number.parseFloat(m[1].replace(',', '.')))
      .filter((n) => Number.isFinite(n) && n > 0);

    return allAmounts.length > 0 ? Math.max(...allAmounts) : null;
  }

  extractDate(text: string): string | null {
    // YYYY-MM-DD sau YYYY/MM/DD sau YYYY.MM.DD
    const isoMatch = text.match(/\b(20\d{2})[./-](\d{2})[./-](\d{2})\b/);
    if (isoMatch) {
      const [, year, month, day] = isoMatch;
      return this.validateDate(year, month, day);
    }

    // DD.MM.YYYY sau DD/MM/YYYY sau DD-MM-YYYY
    const euMatch = text.match(/\b(\d{2})[./-](\d{2})[./-](20\d{2})\b/);
    if (euMatch) {
      const [, day, month, year] = euMatch;
      return this.validateDate(year, month, day);
    }

    return null;
  }

  private validateDate(year: string, month: string, day: string): string | null {
    const y = Number.parseInt(year, 10);
    const m = Number.parseInt(month, 10);
    const d = Number.parseInt(day, 10);

    if (m < 1 || m > 12 || d < 1 || d > 31) {
      return null;
    }

    const candidate = new Date(Date.UTC(y, m - 1, d));
    if (
      candidate.getUTCFullYear() !== y ||
      candidate.getUTCMonth() !== m - 1 ||
      candidate.getUTCDate() !== d
    ) {
      return null;
    }

    return `${year}-${month}-${day}`;
  }
}
