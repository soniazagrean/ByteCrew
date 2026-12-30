import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module';
import { AccountDeletionService } from './account-deletion.service';
import { GdprController } from './gdpr.controller';
import { GdprService } from './gdpr.service';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';
import { VideoDeletionService } from './video-deletion.service';

@Module({
    imports: [StorageModule],
    controllers: [SettingsController, GdprController],
    providers: [
        SettingsService,
        GdprService,
        AccountDeletionService,
        VideoDeletionService,
    ],
    exports: [SettingsService],
})
export class SettingsModule {}
