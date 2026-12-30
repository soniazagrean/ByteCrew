import { NotFoundException } from '@nestjs/common';
import { NotificationType } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { NotificationTriggersService } from './notification-triggers.service';
import { NotificationsService } from './notifications.service';

jest.mock('web-push', () => ({
  setVapidDetails: jest.fn(),
  sendNotification: jest.fn(),
}));

describe('NotificationsService & NotificationTriggersService', () => {
  const mockPrisma = {
    notification: {
      create: jest.fn(),
      createMany: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    notificationPreference: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
  };

  let notificationsService: NotificationsService;
  let triggersService: NotificationTriggersService;

  beforeEach(() => {
    jest.clearAllMocks();
    notificationsService = new NotificationsService(
        mockPrisma as unknown as PrismaService,
    );
    triggersService = new NotificationTriggersService(
        mockPrisma as unknown as PrismaService,
        notificationsService,
    );
  });

  it('creates batch notifications for subscribed users on new discount', async () => {
    mockPrisma.user.findMany.mockResolvedValue([{ id: 'u1' }, { id: 'u2' }]);
    mockPrisma.notification.createMany.mockResolvedValue({ count: 2 });

    await triggersService.onDiscountCreated({
      id: 'd1',
      title: '20% off pizza',
      partner: 'Pizza Place',
      category: 'FOOD',
      percentage: 20,
    });

    expect(mockPrisma.notification.createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          userId: 'u1',
          type: NotificationType.NEW_DISCOUNT,
          entityId: 'd1',
        }),
        expect.objectContaining({
          userId: 'u2',
          type: NotificationType.NEW_DISCOUNT,
          entityId: 'd1',
        }),
      ]),
    });
  });

  it('skips self-comment notifications on reels', async () => {
    await triggersService.onReelCommented({
      reelId: 'r1',
      reelOwnerId: 'u1',
      commenterId: 'u1',
      commentPreview: 'Own comment',
    });

    expect(mockPrisma.notification.create).not.toHaveBeenCalled();
  });

  it('respects opt-out preference on budget alerts', async () => {
    mockPrisma.notificationPreference.findUnique.mockResolvedValue({
      userId: 'u1',
      budgetEnabled: false,
    });

    await triggersService.onBudgetCeilingExceeded({
      userId: 'u1',
      spent: 550,
      ceiling: 500,
      period: '2026-12',
    });

    expect(mockPrisma.notification.create).not.toHaveBeenCalled();
  });

  it('throws NotFoundException when marking a missing notification as read', async () => {
    mockPrisma.notification.findFirst.mockResolvedValue(null);
    await expect(
        notificationsService.markAsRead('u1', 'missing-id'),
    ).rejects.toThrow(NotFoundException);
  });
});