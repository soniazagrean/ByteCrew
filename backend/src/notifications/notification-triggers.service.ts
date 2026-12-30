import { Injectable, Logger } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from './notifications.service';

export interface DiscountCreatedPayload {
    id: string;
    title: string;
    partner: string;
    category: string;
    percentage: number;
}

export interface EventCreatedPayload {
    id: string;
    title: string;
    type: string;
    startsAt: Date;
    location?: string | null;
}

export interface AnnouncementPublishedPayload {
    id: string;
    title: string;
    source?: string | null;
}

export interface ReelCommentedPayload {
    reelId: string;
    reelOwnerId: string;
    commenterId: string;
    commentPreview: string;
}

export interface BudgetCeilingExceededPayload {
    userId: string;
    spent: number;
    ceiling: number;
    period: string;
}

type PreferenceFlag =
    | 'discountsEnabled'
    | 'eventsEnabled'
    | 'announcementsEnabled'
    | 'reelsEnabled'
    | 'budgetEnabled';

@Injectable()
export class NotificationTriggersService {
    private readonly logger = new Logger(NotificationTriggersService.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
    ) {}

    async onDiscountCreated(discount: DiscountCreatedPayload): Promise<void> {
        try {
            const userIds = await this.findSubscribedUserIds('discountsEnabled');
            await this.notifications.createManyForUsers(userIds, {
                type: NotificationType.NEW_DISCOUNT,
                title: `New ${discount.percentage}% discount at ${discount.partner}`,
                body: discount.title,
                entityType: 'discount',
                entityId: discount.id,
                metadata: {
                    category: discount.category,
                    partner: discount.partner,
                    percentage: discount.percentage,
                },
            });
        } catch (error) {
            this.logger.error('Failed to trigger NEW_DISCOUNT notifications', error);
        }
    }

    async onEventCreated(event: EventCreatedPayload): Promise<void> {
        try {
            const userIds = await this.findSubscribedUserIds('eventsEnabled');
            const label = event.type.toLowerCase().replace('_', ' ');
            await this.notifications.createManyForUsers(userIds, {
                type: NotificationType.NEW_EVENT,
                title: `New ${label}: ${event.title}`,
                body: event.location
                    ? `Starts ${event.startsAt.toISOString()} at ${event.location}`
                    : `Starts ${event.startsAt.toISOString()}`,
                entityType: 'event',
                entityId: event.id,
                metadata: {
                    eventType: event.type,
                    startsAt: event.startsAt.toISOString(),
                },
            });
        } catch (error) {
            this.logger.error('Failed to trigger NEW_EVENT notifications', error);
        }
    }

    async onAnnouncementPublished(
        announcement: AnnouncementPublishedPayload,
    ): Promise<void> {
        try {
            const userIds = await this.findSubscribedUserIds('announcementsEnabled');
            await this.notifications.createManyForUsers(userIds, {
                type: NotificationType.NEW_ANNOUNCEMENT,
                title: 'New university announcement',
                body: announcement.title,
                entityType: 'announcement',
                entityId: announcement.id,
                metadata: announcement.source
                    ? { source: announcement.source }
                    : undefined,
            });
        } catch (error) {
            this.logger.error(
                'Failed to trigger NEW_ANNOUNCEMENT notifications',
                error,
            );
        }
    }

    async onReelCommented(payload: ReelCommentedPayload): Promise<void> {
        if (payload.reelOwnerId === payload.commenterId) {
            return;
        }

        try {
            const pref = await this.prisma.notificationPreference.findUnique({
                where: { userId: payload.reelOwnerId },
            });
            if (pref && !pref.reelsEnabled) {
                return;
            }

            await this.notifications.create({
                userId: payload.reelOwnerId,
                type: NotificationType.REEL_COMMENT,
                title: 'New comment on your reel',
                body: payload.commentPreview.slice(0, 140),
                entityType: 'reel',
                entityId: payload.reelId,
            });
        } catch (error) {
            this.logger.error('Failed to trigger REEL_COMMENT notification', error);
        }
    }

    async onBudgetCeilingExceeded(
        payload: BudgetCeilingExceededPayload,
    ): Promise<void> {
        try {
            const pref = await this.prisma.notificationPreference.findUnique({
                where: { userId: payload.userId },
            });
            if (pref && !pref.budgetEnabled) {
                return;
            }

            await this.notifications.create({
                userId: payload.userId,
                type: NotificationType.BUDGET_ALERT,
                title: `Budget ceiling exceeded (${payload.period})`,
                body: `You have spent ${payload.spent.toFixed(2)} out of your ${payload.ceiling.toFixed(2)} limit.`,
                entityType: 'budget',
                metadata: {
                    period: payload.period,
                    spent: payload.spent,
                    ceiling: payload.ceiling,
                },
            });
        } catch (error) {
            this.logger.error('Failed to trigger BUDGET_ALERT notification', error);
        }
    }

    private async findSubscribedUserIds(flag: PreferenceFlag): Promise<string[]> {
        const users = await this.prisma.user.findMany({
            where: {
                OR: [
                    { notificationPreference: null },
                    { notificationPreference: { [flag]: true } },
                ],
            },
            select: { id: true },
        });

        return users.map((u) => u.id);
    }
}