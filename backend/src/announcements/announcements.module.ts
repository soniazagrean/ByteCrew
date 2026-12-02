import { Module } from '@nestjs/common';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsService } from './announcements.service';
import { ScraperEngineService } from './scraper/scraper-engine.service';

@Module({
  controllers: [AnnouncementsController],
  providers: [
    AnnouncementsService,
    ScraperEngineService,
  ],
  exports: [
    AnnouncementsService,
    ScraperEngineService,
  ],
})
export class AnnouncementsModule {}