import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DocumentReportReason, DocumentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
  DocumentReportResponseDto,
  FavoriteStatusDto,
  RatingSummaryDto,
} from './dto/document-engagement-response.dto';
import { DocumentResponseDto } from './dto/document-response.dto';
import { RateDocumentDto } from './dto/rate-document.dto';
import { ReportDocumentDto } from './dto/report-document.dto';

@Injectable()
export class FavoritesRatingsService {
  constructor(private readonly prisma: PrismaService) {}

  private async ensureVisibleDocument(documentId: string): Promise<void> {
    const doc = await this.prisma.document.findUnique({
      where: { id: documentId },
      select: { id: true, status: true },
    });

    if (!doc || doc.status !== DocumentStatus.visible) {
      throw new NotFoundException('Document not found.');
    }
  }

  async addFavorite(userId: string, documentId: string): Promise<FavoriteStatusDto> {
    await this.ensureVisibleDocument(documentId);

    await this.prisma.documentFavorite.upsert({
      where: {
        userId_documentId: { userId, documentId },
      },
      create: { userId, documentId },
      update: {},
    });

    return { documentId, favorited: true };
  }

  async removeFavorite(userId: string, documentId: string): Promise<FavoriteStatusDto> {
    await this.prisma.documentFavorite.deleteMany({
      where: { userId, documentId },
    });

    return { documentId, favorited: false };
  }

  async listFavorites(userId: string): Promise<DocumentResponseDto[]> {
    const rows = await this.prisma.documentFavorite.findMany({
      where: {
        userId,
        document: { status: DocumentStatus.visible },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        document: true,
      },
    });

    return rows.map(({ document }) => ({
      id: document.id,
      title: document.title,
      course: document.course,
      year: document.year,
      semester: document.semester,
      specialization: document.specialization,
      tags: document.tags,
      fileKey: document.fileKey,
      fileType: document.fileType,
      sizeBytes: document.sizeBytes,
      downloadCount: document.downloadCount,
      uploaderId: document.uploaderId,
      createdAt: document.createdAt,
    }));
  }

  async rateDocument(
    userId: string,
    documentId: string,
    dto: RateDocumentDto,
  ): Promise<RatingSummaryDto> {
    await this.ensureVisibleDocument(documentId);

    await this.prisma.documentRating.upsert({
      where: {
        userId_documentId: { userId, documentId },
      },
      create: {
        userId,
        documentId,
        score: dto.score,
      },
      update: {
        score: dto.score,
      },
    });

    return this.getRatingSummary(documentId, userId);
  }

  async removeRating(userId: string, documentId: string): Promise<RatingSummaryDto> {
    await this.ensureVisibleDocument(documentId);

    await this.prisma.documentRating.deleteMany({
      where: { userId, documentId },
    });

    return this.getRatingSummary(documentId, userId);
  }

  async getRatingSummary(documentId: string, userId?: string): Promise<RatingSummaryDto> {
    await this.ensureVisibleDocument(documentId);

    const [agg, userRating] = await Promise.all([
      this.prisma.documentRating.aggregate({
        where: { documentId },
        _avg: { score: true },
        _count: { score: true },
      }),
      userId
        ? this.prisma.documentRating.findUnique({
            where: { userId_documentId: { userId, documentId } },
            select: { score: true },
          })
        : Promise.resolve(null),
    ]);

    const avg = agg._avg.score;

    return {
      documentId,
      averageScore: avg !== null ? Math.round(avg * 100) / 100 : null,
      ratingsCount: agg._count.score,
      userScore: userRating?.score ?? null,
    };
  }

  async reportDocument(
    reporterId: string,
    documentId: string,
    dto: ReportDocumentDto,
  ): Promise<DocumentReportResponseDto> {
    await this.ensureVisibleDocument(documentId);

    try {
      const report = await this.prisma.$transaction(async (tx) => {
        const created = await tx.documentReport.create({
          data: {
            documentId,
            reporterId,
            reason: dto.reason as DocumentReportReason,
            details: dto.details ?? null,
          },
        });

        await tx.document.update({
          where: { id: documentId },
          data: {
            reportCount: { increment: 1 },
            flaggedAt: new Date(),
          },
        });

        return created;
      });

      return {
        id: report.id,
        documentId: report.documentId,
        reason: report.reason,
        details: report.details,
        status: report.status,
        createdAt: report.createdAt,
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('You have already reported this document.');
      }
      throw error;
    }
  }
}