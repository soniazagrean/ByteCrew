import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { NotificationTriggersService } from './notification-triggers.service';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
    imports: [DatabaseModule],
    controllers: [NotificationsController],
    providers: [NotificationsService, NotificationTriggersService],
    exports: [NotificationsService, NotificationTriggersService],
})
export class NotificationsModule {}