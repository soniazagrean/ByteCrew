import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { EmailService } from '../integrations/email/email.service';
import { NotificationTriggersService } from './notification-triggers.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { PushService } from './push.service';

@Module({
  imports: [DatabaseModule],
  controllers: [NotificationsController],
  providers: [
    NotificationsService,
    NotificationTriggersService,
    EmailService,
    PushService,
  ],
  exports: [
    NotificationsService,
    NotificationTriggersService,
    EmailService,
    PushService,
  ],
})
export class NotificationsModule {}
