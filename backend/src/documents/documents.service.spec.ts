import { ServiceUnavailableException, UnprocessableEntityException } from '@nestjs/common';
import { AntivirusService } from '../integrations/antivirus/antivirus.service';
import { PrismaService } from '../database/prisma.service';
import { StorageService } from '../storage/storage.service';
import { DocumentsService } from './documents.service';
import { DOCUMENT_ALLOWED_TYPES, ValidatedDocumentFile } from './upload/upload.constants';

describe('DocumentsService', () => {
  const calls: string[] = [];
  const antivirus = { scan: jest.fn() };
  const storage = { uploadDocument: jest.fn(), deleteDocument: jest.fn() };
  const prisma = { document: { create: jest.fn() } };
  const service = new DocumentsService(
    antivirus as unknown as AntivirusService,
    storage as unknown as StorageService,
    prisma as unknown as PrismaService,
  );

  const file: ValidatedDocumentFile = {
    buffer: Buffer.from('%PDF-1.4 sample'),
    sizeBytes: 15,
    ext: 'pdf',
    mimeType: DOCUMENT_ALLOWED_TYPES.pdf,
  };

  const metadata = { title: 'Exam', course: 'MAP', year: 2, semester: 1, specialization: 'CS' };

  beforeEach(() => {
    jest.clearAllMocks();
    calls.length = 0;
    antivirus.scan.mockImplementation(async () => {
      calls.push('scan');
      return { clean: true };
    });
    storage.uploadDocument.mockImplementation(async () => {
      calls.push('store');
      return { public_id: 'cloudinary-public-id' };
    });
    storage.deleteDocument.mockResolvedValue(undefined);
    prisma.document.create.mockImplementation(async ({ data }) => {
      calls.push('save');
      return { id: 'doc-id', downloadCount: 0, uploaderId: null, createdAt: new Date(0), ...data };
    });
  });

  describe('upload', () => {
    it('scans the file, stores it, then saves the record', async () => {
      await service.upload(file, metadata);

      expect(antivirus.scan).toHaveBeenCalledWith(file.buffer);
      expect(calls).toEqual(['scan', 'store', 'save']);
    });

    it('uploads the file buffer under a server-generated name', async () => {
      await service.upload(file, metadata);

      expect(storage.uploadDocument).toHaveBeenCalledWith(
        file.buffer,
        expect.stringMatching(/^[0-9a-f-]{36}\.pdf$/),
      );
    });

    it('generates a new name for every upload', async () => {
      await service.upload(file, metadata);
      await service.upload(file, metadata);

      const [first, second] = storage.uploadDocument.mock.calls.map(([, name]) => name);
      expect(first).not.toEqual(second);
    });

    it('saves the metadata with the stored file and returns the document', async () => {
      const result = await service.upload(file, metadata);

      expect(prisma.document.create).toHaveBeenCalledWith({
        data: { ...metadata, tags: [], fileKey: 'cloudinary-public-id', fileType: 'pdf', sizeBytes: 15 },
      });
      expect(result).toMatchObject({ id: 'doc-id', title: 'Exam', fileKey: 'cloudinary-public-id' });
    });

    it('deletes the stored file when the record cannot be saved', async () => {
      prisma.document.create.mockRejectedValue(new Error('db down'));

      await expect(service.upload(file, metadata)).rejects.toThrow('db down');
      expect(storage.deleteDocument).toHaveBeenCalledWith('cloudinary-public-id');
    });

    it('keeps the original error when the cleanup also fails', async () => {
      prisma.document.create.mockRejectedValue(new Error('db down'));
      storage.deleteDocument.mockRejectedValue(new Error('storage down'));

      await expect(service.upload(file, metadata)).rejects.toThrow('db down');
    });

    it('rejects an infected file with 422 and never stores it', async () => {
      antivirus.scan.mockResolvedValue({ clean: false, signature: 'Eicar-Signature' });

      await expect(service.upload(file, metadata)).rejects.toBeInstanceOf(UnprocessableEntityException);
      expect(storage.uploadDocument).not.toHaveBeenCalled();
    });

    it('propagates 503 when the scanner is unavailable and never stores the file', async () => {
      antivirus.scan.mockRejectedValue(new ServiceUnavailableException());

      await expect(service.upload(file, metadata)).rejects.toBeInstanceOf(ServiceUnavailableException);
      expect(storage.uploadDocument).not.toHaveBeenCalled();
    });
  });
});
