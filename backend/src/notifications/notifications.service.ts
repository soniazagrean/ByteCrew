import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { Notification, NotificationType, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { EmailService } from '../integrations/email/email.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { UpdateNotificationPreferencesDto } from './dto/notification-preferences.dto';
import { NotificationQueryDto } from './dto/notification-query.dto';
import { PushService } from './push.service';

export interface BroadcastNotificationInput {
  type: NotificationType;
  title: string;
  body: string;
  entityType?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly emailService?: EmailService,
    @Optional() private readonly pushService?: PushService,
  ) {}

  async create(dto: CreateNotificationDto): Promise<Notification> {
    const notification = await this.prisma.notification.create({
      data: {
        userId: dto.userId,
        type: dto.type,
        title: dto.title,
        body: dto.body,
        entityType: dto.entityType ?? null,
        entityId: dto.entityId ?? null,
        metadata: dto.metadata,
      },
    });

    void this.dispatchExternalChannels(dto.userId, notification).catch((err) => {
      this.logger.warn(
        `External notification dispatch failed for ${notification.id}: ${err instanceof Error ? err.message : 'unknown error'}`,
      );
    });

    return notification;
  }

  async createManyForUsers(
    userIds: string[],
    payload: BroadcastNotificationInput,
  ): Promise<number> {
    if (userIds.length === 0) {
      return 0;
    }

    const result = await this.prisma.notification.createMany({
      data: userIds.map((userId) => ({
        userId,
        type: payload.type,
        title: payload.title,
        body: payload.body,
        entityType: payload.entityType ?? null,
        entityId: payload.entityId ?? null,
        metadata: payload.metadata,
      })),
    });

    return result.count;
  }

  async findForUser(userId: string, query: NotificationQueryDto = {}) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: Prisma.NotificationWhereInput = {
      userId,
      ...(query.unreadOnly ? { isRead: false } : {}),
    };

    const [items, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return { items, total, unreadCount, page, limit };
  }

  async markAsRead(userId: string, id: string): Promise<Notification> {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!existing) {
      throw new NotFoundException(`Notification ${id} not found`);
    }

    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true, readAt: new Date() },
    });
  }

  async markAllAsRead(userId: string): Promise<{ updated: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { updated: result.count };
  }

  async getPreferences(userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  async updatePreferences(
    userId: string,
    dto: UpdateNotificationPreferencesDto,
  ) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: dto,
      create: { userId, ...dto },
    });
  }

  private async dispatchExternalChannels(
    userId: string,
    notification: Notification,
  ): Promise<void> {
    if (!this.emailService && !this.pushService) {
      return;
    }

    const prefs = await this.prisma.notificationPreference.findUnique({
      where: { userId },
    });

    const emailEnabled = prefs?.emailEnabled ?? true;
    const pushEnabled = prefs?.pushEnabled ?? true;

    const tasks: Promise<unknown>[] = [];

    if (pushEnabled && this.pushService) {
      tasks.push(
        this.pushService.sendToUser(userId, {
          title: notification.title,
          body: notification.body,
          type: notification.type,
        }),
      );
    }

    if (emailEnabled && this.emailService) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { email: true },
      });
      if (user?.email) {
        tasks.push(
          this.emailService.send({
            to: user.email,
            subject: notification.title,
            text: notification.body,
          }),
        );
      }
    }

    await Promise.all(tasks);
  }
}
