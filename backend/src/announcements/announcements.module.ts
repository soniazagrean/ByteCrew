import { Module } from '@nestjs/common';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsService } from './announcements.service';
import { AnnouncementBookmarksService } from './bookmarks.service';
import { ScraperSourcesController } from './scraper-sources.controller';
import { ScraperSourcesService } from './sources.service';
import { ScraperEngineService } from './scraper/scraper-engine.service';
import {ScraperScheduler} from "@/announcements/scraper/scraper.scheduler";

@Module({
  controllers: [AnnouncementsController, ScraperSourcesController],
  providers: [
    AnnouncementsService,
    AnnouncementBookmarksService,
    ScraperSourcesService,
    ScraperEngineService,
    ScraperEngineService,
    ScraperScheduler,
  ],
  exports: [
    AnnouncementsService,
    ScraperEngineService,
  ],
})
export class AnnouncementsModule {}