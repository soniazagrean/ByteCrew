import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AntivirusService } from '../integrations/antivirus/antivirus.service';
import { StorageModule } from '../storage/storage.module';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { FavoritesRatingsService } from './favorites-ratings.service';

@Module({
  imports: [AuthModule, StorageModule],
  controllers: [DocumentsController],
  providers: [DocumentsService, FavoritesRatingsService, AntivirusService],
  exports: [DocumentsService, FavoritesRatingsService],
})
export class DocumentsModule {}