import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

const userSelect = { id: true, email: true, role: true, bannedAt: true, createdAt: true } as const;

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  listUsers() {
    return this.prisma.user.findMany({ select: userSelect, orderBy: { createdAt: 'desc' } });
  }

  async setBanned(adminId: string, userId: string, banned: boolean) {
    if (banned && adminId === userId) throw new BadRequestException('You cannot ban yourself.');
    await this.requireUser(userId);
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: { bannedAt: banned ? new Date() : null },
      select: userSelect,
    });
    if (banned) {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return user;
  }

  async setRole(adminId: string, userId: string, role: UserRole) {
    if (adminId === userId) throw new BadRequestException('You cannot change your own role.');
    await this.requireUser(userId);
    return this.prisma.user.update({ where: { id: userId }, data: { role }, select: userSelect });
  }

  async listReports() {
    const [documents, reels] = await Promise.all([
      this.prisma.documentReport.findMany({
        where: { status: 'open' },
        include: { document: { select: { id: true, title: true, status: true } } },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.reelReport.findMany({
        where: { status: 'open' },
        include: { reel: { select: { id: true, caption: true, status: true } } },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    return {
      documents: documents.map((r) => ({ ...r, type: 'document' as const })),
      reels: reels.map((r) => ({ ...r, type: 'reel' as const })),
    };
  }

  /** Marks a report resolved; with removeContent, also takes the reported content down. */
  async reviewReport(type: 'document' | 'reel', id: string, removeContent: boolean) {
    if (type === 'document') {
      const report = await this.prisma.documentReport.findUnique({ where: { id } });
      if (!report) throw new NotFoundException('Report not found.');
      if (removeContent) {
        await this.prisma.document.update({ where: { id: report.documentId }, data: { status: 'removed' } });
      }
      return this.prisma.documentReport.update({ where: { id }, data: { status: 'resolved' } });
    }
    const report = await this.prisma.reelReport.findUnique({ where: { id } });
    if (!report) throw new NotFoundException('Report not found.');
    if (removeContent) {
      await this.prisma.reel.update({ where: { id: report.reelId }, data: { status: 'removed' } });
    }
    return this.prisma.reelReport.update({ where: { id }, data: { status: 'resolved' } });
  }

  private async requireUser(id: string) {
    if (!(await this.prisma.user.findUnique({ where: { id }, select: { id: true } }))) {
      throw new NotFoundException('User not found.');
    }
  }
}
