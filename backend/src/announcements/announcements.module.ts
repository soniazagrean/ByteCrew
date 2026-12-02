import { Module } from '@nestjs/common';
import { ScraperEngineService } from './scraper/scraper-engine.service';

@Module({
  providers: [ScraperEngineService],
  exports: [ScraperEngineService],
})
export class AnnouncementsModule {}