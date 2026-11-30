import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { StorageModule } from '../storage/storage.module';
import { ReelsController } from './reels.controller';
import { ReelsService } from './reels.service';
import { TranscodingService } from './transcoding.service';
import { reelUploadOptions } from './upload/reel-upload.options';
import { ReelUploadSweeper } from './upload/reel-upload.sweeper';

@Module({
  imports: [StorageModule, MulterModule.registerAsync({ useFactory: reelUploadOptions })],
  controllers: [ReelsController],
  providers: [ReelsService, TranscodingService, ReelUploadSweeper],
})
export class ReelsModule {}
