import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { StorageModule } from '../storage/storage.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AuditLogService } from './audit-log.service';
import { ReelModerationService } from './reel-moderation.service';

@Module({
  imports: [NotificationsModule, StorageModule],
  controllers: [AdminController],
  providers: [AdminService, AuditLogService, ReelModerationService],
})
export class AdminModule {}
