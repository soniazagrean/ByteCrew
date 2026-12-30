import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createWorker } from 'tesseract.js';

@Injectable()
export class OcrService {
  async extractText(imageBuffer: Buffer, lang = 'ron+eng'): Promise<string> {
    const worker = await createWorker(lang);
    try {
      const {
        data: { text },
      } = await worker.recognize(imageBuffer);
      return text;
    } catch (error) {
      throw new ServiceUnavailableException(
        `OCR processing failed: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    } finally {
      await worker.terminate();
    }
  }
}
