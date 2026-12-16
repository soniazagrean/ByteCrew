import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

export type AuditAction =
  | 'user_banned'
  | 'user_unbanned'
  | 'user_warned'
  | 'role_changed'
  | 'report_dismissed'
  | 'content_removed'
  | 'reel_hidden'
  | 'reel_removed'
  | 'reel_restored';
export type AuditTarget = 'user' | 'document' | 'reel';

/** Records admin actions (ban, role change, report review, reel moderation) for the audit log view. */
@Injectable()
export class AuditLogService {
  constructor(private readonly prisma: PrismaService) {}

  async record(
    adminId: string,
    action: AuditAction,
    targetType: AuditTarget,
    targetId: string,
    details?: Prisma.InputJsonObject,
  ): Promise<void> {
    await this.prisma.adminAuditLog.create({ data: { adminId, action, targetType, targetId, details } });
  }

  /** The most recent actions first, with the email of the admin who made them. */
  async list(limit = 200) {
    const rows = await this.prisma.adminAuditLog.findMany({
      include: { admin: { select: { email: true } } },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return rows.map(({ admin, ...row }) => ({ ...row, adminEmail: admin?.email ?? null }));
  }
}
