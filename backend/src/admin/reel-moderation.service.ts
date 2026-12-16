import { Injectable, NotFoundException } from '@nestjs/common';
import { NotificationType, Prisma, ReelReportStatus, ReelStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { StorageService } from '../storage/storage.service';
import { AuditLogService } from './audit-log.service';

export const REEL_MODERATION_VIEWS = ['flagged', 'hidden', 'removed', 'all'] as const;
export type ReelModerationView = (typeof REEL_MODERATION_VIEWS)[number];

export const REEL_MODERATION_ACTIONS = ['hide', 'remove', 'restore'] as const;
export type ReelModerationAction = (typeof REEL_MODERATION_ACTIONS)[number];

const VIEW_FILTERS: Record<ReelModerationView, Prisma.ReelWhereInput> = {
  flagged: { flaggedAt: { not: null }, status: { not: ReelStatus.removed } },
  hidden: { status: ReelStatus.hidden },
  removed: { status: ReelStatus.removed },
  all: {},
};

const OUTCOMES = {
  hide: { status: ReelStatus.hidden, audit: 'reel_hidden' },
  remove: { status: ReelStatus.removed, audit: 'reel_removed' },
  restore: { status: ReelStatus.visible, audit: 'reel_restored' },
} as const;

/** Reel moderation for admins: review reported reels, hide, remove or restore them and warn their authors. */
@Injectable()
export class ReelModerationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
    private readonly notifications: NotificationsService,
    private readonly storage: StorageService,
  ) {}

  /** Reels of one view, the most reported first, with their open reports, author and earlier warnings. */
  async list(view: ReelModerationView) {
    const reels = await this.prisma.reel.findMany({
      where: VIEW_FILTERS[view],
      include: {
        reports: { where: { status: ReelReportStatus.open }, orderBy: { createdAt: 'desc' } },
        _count: { select: { comments: true } },
      },
      orderBy: [{ reportCount: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    });
    const authorIds = [...new Set(reels.map((reel) => reel.authorId))];
    const [authors, warnings] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: authorIds } }, select: { id: true, email: true } }),
      this.prisma.adminAuditLog.findMany({
        where: { action: 'user_warned', targetType: 'user', targetId: { in: authorIds } },
        select: { targetId: true },
      }),
    ]);
    const emails = new Map(authors.map((author) => [author.id, author.email]));

    return reels.map(({ reports, _count, videoKey, ...reel }) => ({
      id: reel.id,
      caption: reel.caption,
      status: reel.status,
      reportCount: reel.reportCount,
      flaggedAt: reel.flaggedAt,
      durationSeconds: reel.durationSeconds,
      commentCount: _count.comments,
      createdAt: reel.createdAt,
      author: {
        id: reel.authorId,
        email: emails.get(reel.authorId) ?? null,
        warnings: warnings.filter((warning) => warning.targetId === reel.authorId).length,
      },
      openReports: reports.map(({ id, reason, details, createdAt }) => ({ id, reason, details, createdAt })),
      ...this.media(videoKey),
    }));
  }

  /** Changes the reel's status and closes its open reports. Restoring also clears the flag, so new reports start over. */
  async moderate(adminId: string, reelId: string, action: ReelModerationAction) {
    const reel = await this.requireReel(reelId);
    const outcome = OUTCOMES[action];
    const [updated, resolved] = await this.prisma.$transaction([
      this.prisma.reel.update({
        where: { id: reelId },
        data: { status: outcome.status, ...(action === 'restore' && { flaggedAt: null, reportCount: 0 }) },
      }),
      this.prisma.reelReport.updateMany({
        where: { reelId, status: ReelReportStatus.open },
        data: { status: ReelReportStatus.resolved },
      }),
    ]);
    await this.audit.record(adminId, outcome.audit, 'reel', reelId, {
      caption: reel.caption,
      resolvedReports: resolved.count,
    });
    return { id: updated.id, status: updated.status };
  }

  /** Sends the author a notification with the moderator's message. */
  async warnAuthor(adminId: string, reelId: string, message: string) {
    const reel = await this.requireReel(reelId);
    const author = await this.prisma.user.findUnique({ where: { id: reel.authorId }, select: { email: true } });
    if (!author) throw new NotFoundException('The author of this reel no longer has an account.');

    await this.notifications.create({
      userId: reel.authorId,
      type: NotificationType.SYSTEM,
      title: 'Warning from the moderators',
      body: message,
      entityType: 'reel',
      entityId: reelId,
    });
    await this.audit.record(adminId, 'user_warned', 'user', reel.authorId, { email: author.email, reelId, message });
    return { warned: true };
  }

  private async requireReel(id: string) {
    const reel = await this.prisma.reel.findUnique({ where: { id } });
    if (!reel) throw new NotFoundException('Reel not found.');
    return reel;
  }

  /** Signed preview URLs; null when video storage is not configured, so the queue still loads. */
  private media(videoKey: string): { videoUrl: string | null; thumbnailUrl: string | null } {
    try {
      return {
        videoUrl: this.storage.generateVideoUrl(videoKey),
        thumbnailUrl: this.storage.generateVideoThumbnailUrl(videoKey),
      };
    } catch {
      return { videoUrl: null, thumbnailUrl: null };
    }
  }
}
