import { Injectable, Logger } from '@nestjs/common';
import * as webPush from 'web-push';
import { PrismaService } from '../database/prisma.service';
import { SubscribePushDto } from './dto/push-subscription.dto';

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  type?: string;
}

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private readonly configured: boolean;
  private readonly publicKey: string | null;

  constructor(private readonly prisma: PrismaService) {
    const publicKey = process.env.VAPID_PUBLIC_KEY ?? null;
    const privateKey = process.env.VAPID_PRIVATE_KEY ?? null;
    const subject = process.env.VAPID_SUBJECT ?? 'mailto:admin@campuspulse.local';

    this.publicKey = publicKey;

    if (publicKey && privateKey) {
      webPush.setVapidDetails(subject, publicKey, privateKey);
      this.configured = true;
    } else {
      this.configured = false;
      this.logger.warn(
        'VAPID keys are not configured; web push delivery is disabled (log-only mode).',
      );
    }
  }

  getPublicKey(): { publicKey: string | null } {
    return { publicKey: this.publicKey };
  }

  async subscribe(userId: string, dto: SubscribePushDto) {
    return this.prisma.pushSubscription.upsert({
      where: { endpoint: dto.endpoint },
      update: {
        userId,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
      },
      create: {
        userId,
        endpoint: dto.endpoint,
        p256dh: dto.keys.p256dh,
        auth: dto.keys.auth,
      },
    });
  }

  async unsubscribe(userId: string, endpoint: string): Promise<{ removed: number }> {
    const result = await this.prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
    return { removed: result.count };
  }

  async sendToUser(userId: string, payload: PushPayload): Promise<number> {
    if (!this.configured) {
      this.logger.log(`[DRY-RUN push] userId=${userId} title="${payload.title}"`);
      return 0;
    }

    const subscriptions = await this.prisma.pushSubscription.findMany({
      where: { userId },
    });

    if (subscriptions.length === 0) {
      return 0;
    }

    let sent = 0;
    const body = JSON.stringify(payload);

    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await webPush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            body,
          );
          sent += 1;
        } catch (error) {
          const statusCode =
            error && typeof error === 'object' && 'statusCode' in error
              ? (error as { statusCode: number }).statusCode
              : undefined;

          if (statusCode === 404 || statusCode === 410) {
            await this.prisma.pushSubscription.deleteMany({
              where: { id: sub.id },
            });
          } else {
            this.logger.error(
              `Web push failed for subscription ${sub.id}: ${error instanceof Error ? error.message : 'unknown error'}`,
            );
          }
        }
      }),
    );

    return sent;
  }
}
