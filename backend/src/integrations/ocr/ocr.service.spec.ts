import { ServiceUnavailableException } from '@nestjs/common';
import { createWorker } from 'tesseract.js';
import { OcrService } from './ocr.service';

jest.mock('tesseract.js', () => ({
  createWorker: jest.fn(),
}));

describe('OcrService', () => {
  let service: OcrService;
  const recognizeMock = jest.fn();
  const terminateMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (createWorker as jest.Mock).mockResolvedValue({
      recognize: recognizeMock,
      terminate: terminateMock,
    });
    service = new OcrService();
  });

  it('extracts text and terminates the worker', async () => {
    recognizeMock.mockResolvedValue({ data: { text: 'TOTAL 42.50 LEI' } });

    const text = await service.extractText(Buffer.from('fake-image'));

    expect(text).toBe('TOTAL 42.50 LEI');
    expect(createWorker).toHaveBeenCalledWith('ron+eng');
    expect(terminateMock).toHaveBeenCalledTimes(1);
  });

  it('throws ServiceUnavailableException and still terminates worker on failure', async () => {
    recognizeMock.mockRejectedValue(new Error('engine crash'));

    await expect(service.extractText(Buffer.from('fake-image'))).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(terminateMock).toHaveBeenCalledTimes(1);
  });
});
