import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Reel, ReelComment, ReelReport, ReelStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { authorNames } from './author-names';
import { CommentDto, ListCommentsDto, PaginatedCommentsDto } from './dto/comment.dto';
import { ReelReportDto, ReportReelDto } from './dto/report-reel.dto';

export function toCommentDto(comment: ReelComment, authorName: string | null = null): CommentDto {
  return {
    id: comment.id,
    reelId: comment.reelId,
    authorId: comment.authorId,
    authorName,
    body: comment.body,
    createdAt: comment.createdAt,
  };
}

export function toReportDto(report: ReelReport): ReelReportDto {
  return {
    id: report.id,
    reelId: report.reelId,
    reason: report.reason,
    details: report.details,
    status: report.status,
    createdAt: report.createdAt,
  };
}

@Injectable()
export class CommentsModerationService {
  private readonly logger = new Logger(CommentsModerationService.name);
  private readonly hideThreshold = readPositiveInt('REELS_REPORT_HIDE_THRESHOLD', 5);

  constructor(private readonly prisma: PrismaService) {}

  async addComment(reelId: string, authorId: string, body: string): Promise<CommentDto> {
    await this.requireVisibleReel(reelId);
    let comment: ReelComment;
    try {
      comment = await this.prisma.reelComment.create({ data: { reelId, authorId, body } });
    } catch (error) {
      throw reelGoneOr(error);
    }
    const names = await authorNames(this.prisma, [authorId]);
    return toCommentDto(comment, names.get(authorId) ?? null);
  }

  async listComments(reelId: string, query: ListCommentsDto): Promise<PaginatedCommentsDto> {
    await this.requireVisibleReel(reelId);
    const limit = query.limit ?? 20;
    const rows = await this.prisma.reelComment.findMany({
      where: { reelId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(query.cursor && { cursor: { id: query.cursor }, skip: 1 }),
    });
    const items = rows.slice(0, limit);
    const names = await authorNames(this.prisma, items.map((comment) => comment.authorId));
    return {
      items: items.map((comment) => toCommentDto(comment, names.get(comment.authorId) ?? null)),
      nextCursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async deleteComment(reelId: string, commentId: string, userId: string): Promise<void> {
    const comment = await this.prisma.reelComment.findFirst({ where: { id: commentId, reelId } });
    if (!comment) {
      throw new NotFoundException('Comment not found.');
    }
    if (comment.authorId !== userId) {
      throw new ForbiddenException('You can only delete your own comments.');
    }
    await this.prisma.reelComment.deleteMany({ where: { id: commentId, authorId: userId } });
  }

  async report(reelId: string, reporterId: string, dto: ReportReelDto): Promise<ReelReportDto> {
    const reel = await this.requireVisibleReel(reelId);
    if (reel.authorId === reporterId) {
      throw new BadRequestException('You cannot report your own reel.');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const report = await tx.reelReport.create({
          data: { reelId, reporterId, reason: dto.reason, details: dto.details || null },
        });
        const updated = await tx.reel.update({
          where: { id: reelId },
          data: { reportCount: { increment: 1 }, ...(reel.flaggedAt ? {} : { flaggedAt: new Date() }) },
        });
        if (updated.reportCount >= this.hideThreshold && updated.status === ReelStatus.visible) {
          await tx.reel.update({ where: { id: reelId }, data: { status: ReelStatus.hidden } });
          this.logger.warn(`Reel ${reelId} was hidden for review after ${updated.reportCount} reports`);
        }
        return toReportDto(report);
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('You have already reported this reel.');
      }
      throw reelGoneOr(error);
    }
  }

  private async requireVisibleReel(reelId: string): Promise<Reel> {
    const reel = await this.prisma.reel.findFirst({ where: { id: reelId, status: ReelStatus.visible } });
    if (!reel) {
      throw new NotFoundException('Reel not found.');
    }
    return reel;
  }
}

function reelGoneOr(error: unknown): unknown {
  if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2003' || error.code === 'P2025')) {
    return new NotFoundException('Reel not found.');
  }
  return error;
}

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer, got "${raw}"`);
  }
  return value;
}
