import { Module } from '@nestjs/common';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementBookmarksService } from './bookmarks.service';
import { ScraperEngineService } from './scraper/scraper-engine.service';

@Module({
  controllers: [AnnouncementsController],
  providers: [
    AnnouncementsService,
    AnnouncementBookmarksService,
    ScraperEngineService,
  ],
  exports: [
    AnnouncementsService,
    ScraperEngineService,
  ],
})
export class AnnouncementsModule {}