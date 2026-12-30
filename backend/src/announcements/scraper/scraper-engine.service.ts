import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { ScraperRunStatus, ScraperSource as ScraperSourceRecord } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import {
  parseAnnouncements,
  ScrapedAnnouncement,
} from './announcement-parser';
import {
  parseSelectors,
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

export interface SourceRunResult extends ScrapeResult {
  status: 'success' | 'failed';
  error: string | null;
}

const MAX_ERROR_LENGTH = 500;

export function toScraperConfig(record: ScraperSourceRecord): ScraperSource {
  return {
    id: record.id,
    faculty: record.faculty,
    url: record.url,
    maxPages: record.maxPages,
    selectors: parseSelectors(record.selectors),
  };
}

function emptyResult(source: string): ScrapeResult {
  return {
    source,
    pagesFetched: 0,
    found: 0,
    created: 0,
    updated: 0,
    unchanged: 0,
    skipped: 0,
  };
}

@Injectable()
export class ScraperEngineService {
  private readonly logger = new Logger(
    ScraperEngineService.name,
  );

  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private readonly running = new Set<string>();

  async scrapeAll(): Promise<SourceRunResult[]> {
    const sources = await this.prisma.scraperSource.findMany({
      where: { enabled: true },
      orderBy: { createdAt: 'asc' },
    });
    const results: SourceRunResult[] = [];

    for (const source of sources) {
      if (this.running.has(source.id)) {
        continue;
      }
      results.push(await this.runSource(source));
    }

    return results;
  }

  isRunning(sourceId: string): boolean {
    return this.running.has(sourceId);
  }

  async runSource(source: ScraperSourceRecord): Promise<SourceRunResult> {
    if (this.running.has(source.id)) {
      throw new ConflictException('This source is already being scraped.');
    }
    this.running.add(source.id);

    try {
      await this.prisma.scraperSource.update({
        where: { id: source.id },
        data: {
          lastRunAt: new Date(),
          lastRunStatus: ScraperRunStatus.running,
          lastRunError: null,
        },
      });

      try {
        const result = await this.scrapeSource(toScraperConfig(source));
        await this.prisma.scraperSource.update({
          where: { id: source.id },
          data: {
            lastRunStatus: ScraperRunStatus.success,
            lastRunFound: result.found,
            lastRunCreated: result.created,
            lastRunUpdated: result.updated,
          },
        });
        return { ...result, status: 'success', error: null };
      } catch (error) {
        const message = (error instanceof Error ? error.message : String(error)).slice(0, MAX_ERROR_LENGTH);
        this.logger.warn(`Scraping ${source.id} failed: ${message}`);
        await this.prisma.scraperSource.update({
          where: { id: source.id },
          data: {
            lastRunStatus: ScraperRunStatus.failed,
            lastRunError: message,
            lastRunFound: null,
            lastRunCreated: null,
            lastRunUpdated: null,
          },
        });
        return { ...emptyResult(source.id), status: 'failed', error: message };
      }
    } finally {
      this.running.delete(source.id);
    }
  }

  async scrapeSource(
    source: ScraperSource,
  ): Promise<ScrapeResult> {
    const result = emptyResult(source.id);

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