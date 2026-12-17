import { ConflictException, NotFoundException } from '@nestjs/common';
import {
  DocumentReportReason,
  DocumentReportStatus,
  DocumentStatus,
  Prisma,
} from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { FavoritesRatingsService } from './favorites-ratings.service';

describe('FavoritesRatingsService', () => {
  const docId = '11111111-1111-1111-1111-111111111111';
  const userId = '22222222-2222-2222-2222-222222222222';

  let prisma: {
    document: { findUnique: jest.Mock; update: jest.Mock };
    documentFavorite: { upsert: jest.Mock; deleteMany: jest.Mock; findMany: jest.Mock };
    documentRating: {
      upsert: jest.Mock;
      deleteMany: jest.Mock;
      aggregate: jest.Mock;
      findUnique: jest.Mock;
    };
    documentReport: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let service: FavoritesRatingsService;

  beforeEach(() => {
    prisma = {
      document: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      documentFavorite: {
        upsert: jest.fn(),
        deleteMany: jest.fn(),
        findMany: jest.fn(),
      },
      documentRating: {
        upsert: jest.fn(),
        deleteMany: jest.fn(),
        aggregate: jest.fn(),
        findUnique: jest.fn(),
      },
      documentReport: {
        create: jest.fn(),
      },
      $transaction: jest.fn((cb: (tx: typeof prisma) => Promise<unknown>) => cb(prisma)),
    };

    service = new FavoritesRatingsService(prisma as unknown as PrismaService);
  });

  describe('favorites', () => {
    it('adds a visible document to favorites', async () => {
      prisma.document.findUnique.mockResolvedValue({ id: docId, status: DocumentStatus.visible });
      prisma.documentFavorite.upsert.mockResolvedValue({ userId, documentId: docId });

      const res = await service.addFavorite(userId, docId);

      expect(res).toEqual({ documentId: docId, favorited: true });
      expect(prisma.documentFavorite.upsert).toHaveBeenCalled();
    });

    it('throws NotFoundException when favoriting a missing or removed document', async () => {
      prisma.document.findUnique.mockResolvedValue({ id: docId, status: DocumentStatus.removed });

      await expect(service.addFavorite(userId, docId)).rejects.toThrow(NotFoundException);
    });

    it('removes a document from favorites idempotently', async () => {
      prisma.documentFavorite.deleteMany.mockResolvedValue({ count: 1 });

      const res = await service.removeFavorite(userId, docId);

      expect(res).toEqual({ documentId: docId, favorited: false });
    });
  });

  describe('ratings', () => {
    it('upserts a 1-5 rating and returns rounded average and count', async () => {
      prisma.document.findUnique.mockResolvedValue({ id: docId, status: DocumentStatus.visible });
      prisma.documentRating.upsert.mockResolvedValue({});
      prisma.documentRating.aggregate.mockResolvedValue({
        _avg: { score: 4.333333 },
        _count: { score: 3 },
      });
      prisma.documentRating.findUnique.mockResolvedValue({ score: 5 });

      const summary = await service.rateDocument(userId, docId, { score: 5 });

      expect(summary).toEqual({
        documentId: docId,
        averageScore: 4.33,
        ratingsCount: 3,
        userScore: 5,
      });
    });

    it('returns null averageScore when there are no ratings', async () => {
      prisma.document.findUnique.mockResolvedValue({ id: docId, status: DocumentStatus.visible });
      prisma.documentRating.aggregate.mockResolvedValue({
        _avg: { score: null },
        _count: { score: 0 },
      });

      const summary = await service.getRatingSummary(docId);

      expect(summary).toEqual({
        documentId: docId,
        averageScore: null,
        ratingsCount: 0,
        userScore: null,
      });
    });
  });

  describe('reports', () => {
    it('creates a report in the moderation queue and increments reportCount', async () => {
      const createdAt = new Date('2026-12-01T19:00:00.000Z');
      prisma.document.findUnique.mockResolvedValue({ id: docId, status: DocumentStatus.visible });
      prisma.documentReport.create.mockResolvedValue({
        id: 'report-1',
        documentId: docId,
        reporterId: userId,
        reason: DocumentReportReason.copyright,
        details: 'Scanned textbook',
        status: DocumentReportStatus.open,
        createdAt,
      });
      prisma.document.update.mockResolvedValue({});

      const report = await service.reportDocument(userId, docId, {
        reason: DocumentReportReason.copyright,
        details: 'Scanned textbook',
      });

      expect(prisma.document.update).toHaveBeenCalledWith({
        where: { id: docId },
        data: {
          reportCount: { increment: 1 },
          flaggedAt: expect.any(Date),
        },
      });
      expect(report).toEqual({
        id: 'report-1',
        documentId: docId,
        reason: DocumentReportReason.copyright,
        details: 'Scanned textbook',
        status: DocumentReportStatus.open,
        createdAt,
      });
    });

    it('throws ConflictException when user reports the same document twice', async () => {
      prisma.document.findUnique.mockResolvedValue({ id: docId, status: DocumentStatus.visible });
      const duplicateErr = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '6.0.0',
      });
      prisma.documentReport.create.mockRejectedValue(duplicateErr);

      await expect(
        service.reportDocument(userId, docId, { reason: DocumentReportReason.spam }),
      ).rejects.toThrow(ConflictException);
    });
  });
});