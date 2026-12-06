import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import {
  parseAnnouncements,
  ScrapedAnnouncement,
} from './announcement-parser';
import {
  SCRAPER_SOURCES,
  ScraperSource,
} from './scraper-sources.config';

export interface ScrapeResult {
  source: string;
  pagesFetched: number;
  found: number;
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
}

@Injectable()
export class ScraperEngineService {
  private readonly logger = new Logger(
    ScraperEngineService.name,
  );

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async scrapeAll(): Promise<ScrapeResult[]> {
    const results: ScrapeResult[] = [];

    for (const source of SCRAPER_SOURCES) {
      results.push(await this.scrapeSource(source));
    }

    return results;
  }

  async scrapeSource(
    source: ScraperSource,
  ): Promise<ScrapeResult> {
    const result: ScrapeResult = {
      source: source.id,
      pagesFetched: 0,
      found: 0,
      created: 0,
      updated: 0,
      unchanged: 0,
      skipped: 0,
    };

    let pageUrl: string | null = source.url;

    const visited = new Set<string>();
    const processed = new Set<string>();

    while (
      pageUrl &&
      result.pagesFetched < source.maxPages &&
      !visited.has(pageUrl)
    ) {
      visited.add(pageUrl);

      this.logger.log(`Fetching ${pageUrl}`);

      const html = await this.fetchPage(pageUrl);

      const parsed = parseAnnouncements(
        html,
        source,
        pageUrl,
      );

      result.pagesFetched++;
      result.skipped += parsed.skipped;

      if (parsed.announcements.length === 0) {
        throw new Error(
          `No valid announcements found at ${pageUrl}. Check source selectors.`,
        );
      }

      for (const announcement of parsed.announcements) {
        if (processed.has(announcement.url)) {
          result.skipped++;
          continue;
        }

        processed.add(announcement.url);
        result.found++;

        const status = await this.saveAnnouncement(
          announcement,
        );

        result[status]++;
      }

      pageUrl = parsed.nextPageUrl;

      if (
        pageUrl &&
        result.pagesFetched < source.maxPages &&
        !visited.has(pageUrl)
      ) {
        await new Promise<void>((resolve) =>
          setTimeout(resolve, 1000),
        );
      }
    }

    this.logger.log(
      `Scrape completed: ${JSON.stringify(result)}`,
    );

    return result;
  }

  private async fetchPage(url: string): Promise<string> {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'ByteCrew-StudentHub/1.0',
        Accept: 'text/html',
      },
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
    });

    if (!response.ok) {
      throw new Error(
        `Scraping request failed: HTTP ${response.status}`,
      );
    }

    return response.text();
  }

  private async saveAnnouncement(
    announcement: ScrapedAnnouncement,
  ): Promise<'created' | 'updated' | 'unchanged'> {
    const existing = await this.prisma.announcement.findUnique({
      where: {
        url: announcement.url,
      },
      select: {
        contentHash: true,
      },
    });

    if (existing?.contentHash === announcement.contentHash) {
      return 'unchanged';
    }

    await this.prisma.announcement.upsert({
      where: {
        url: announcement.url,
      },
      create: announcement,
      update: {
        title: announcement.title,
        description: announcement.description,
        faculty: announcement.faculty,
        source: announcement.source,
        imageUrl: announcement.imageUrl,
        publishedAt: announcement.publishedAt,
        contentHash: announcement.contentHash,
      },
    });

    return existing ? 'updated' : 'created';
  }
}