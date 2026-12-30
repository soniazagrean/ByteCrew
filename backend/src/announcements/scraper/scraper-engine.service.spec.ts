import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { ScraperEngineService } from './scraper-engine.service';
import { FMI_STUDENTS_SOURCE } from './scraper-sources.config';
import { parseAnnouncements } from './announcement-parser';

describe('ScraperEngineService', () => {
  let service: ScraperEngineService;

  const source = {
    ...FMI_STUDENTS_SOURCE,
    maxPages: 1,
  };

  const prisma = {
    announcement: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
    scraperSource: {
      findMany: jest.fn(),
      update: jest.fn(),
    },
  };

  const record = {
    id: source.id,
    name: 'Anunțuri studenți FMI',
    faculty: source.faculty,
    url: source.url,
    maxPages: 1,
    selectors: { ...source.selectors },
    enabled: true,
    lastRunAt: null,
    lastRunStatus: null,
    lastRunError: null,
    lastRunFound: null,
    lastRunCreated: null,
    lastRunUpdated: null,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    updatedAt: new Date('2026-12-01T00:00:00.000Z'),
  };

  const html = `
    <div class="post-wrap">
      <div class="post">
        <h2 class="title">
          <a href="/announcement/">Test announcement</a>
        </h2>
        <div class="postmeta-primary">
          <span class="meta_date">02.12.2026</span>
        </div>
        <div class="entry">Test description</div>
      </div>
    </div>
  `;

  beforeEach(() => {
    jest.resetAllMocks();

    service = new ScraperEngineService(
      prisma as unknown as PrismaService,
    );

    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(html, { status: 200 }),
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('creates new announcements', async () => {
    prisma.announcement.findUnique.mockResolvedValue(null);

    const result = await service.scrapeSource(source);

    expect(result.created).toBe(1);
    expect(result.found).toBe(1);
    expect(result.pagesFetched).toBe(1);
    expect(prisma.announcement.upsert)
      .toHaveBeenCalledTimes(1);
  });

  it('does not rewrite unchanged announcements', async () => {
    const parsed = parseAnnouncements(
      html,
      source,
      source.url,
    );

    prisma.announcement.findUnique.mockResolvedValue({
      contentHash: parsed.announcements[0].contentHash,
    });

    const result = await service.scrapeSource(source);

    expect(result.unchanged).toBe(1);
    expect(result.created).toBe(0);
    expect(result.updated).toBe(0);
    expect(prisma.announcement.upsert)
      .not.toHaveBeenCalled();
  });

  it('updates announcements when content changes', async () => {
    prisma.announcement.findUnique.mockResolvedValue({
      contentHash: 'old-hash',
    });

    const result = await service.scrapeSource(source);

    expect(result.updated).toBe(1);
    expect(result.created).toBe(0);
    expect(prisma.announcement.upsert)
      .toHaveBeenCalledTimes(1);
  });

  it('reports failed HTTP requests', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('', { status: 503 }),
    );

    await expect(
      service.scrapeSource(source),
    ).rejects.toThrow('HTTP 503');

    expect(prisma.announcement.upsert)
      .not.toHaveBeenCalled();
  });

  it('detects invalid or changed page structure', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response('<html></html>', { status: 200 }),
    );

    await expect(
      service.scrapeSource(source),
    ).rejects.toThrow('No valid announcements found');
  });

  describe('runSource', () => {
    it('marks the source as running, then records a successful run', async () => {
      prisma.announcement.findUnique.mockResolvedValue(null);

      const result = await service.runSource(record);

      expect(result).toEqual(expect.objectContaining({ status: 'success', error: null, found: 1, created: 1 }));
      expect(prisma.scraperSource.update).toHaveBeenNthCalledWith(1, {
        where: { id: source.id },
        data: { lastRunAt: expect.any(Date), lastRunStatus: 'running', lastRunError: null },
      });
      expect(prisma.scraperSource.update).toHaveBeenNthCalledWith(2, {
        where: { id: source.id },
        data: { lastRunStatus: 'success', lastRunFound: 1, lastRunCreated: 1, lastRunUpdated: 0 },
      });
      expect(service.isRunning(source.id)).toBe(false);
    });

    it('records the error when the scrape fails, without throwing', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(new Response('', { status: 503 }));

      const result = await service.runSource(record);

      expect(result.status).toBe('failed');
      expect(result.error).toContain('HTTP 503');
      expect(prisma.scraperSource.update).toHaveBeenLastCalledWith({
        where: { id: source.id },
        data: {
          lastRunStatus: 'failed',
          lastRunError: expect.stringContaining('HTTP 503'),
          lastRunFound: null,
          lastRunCreated: null,
          lastRunUpdated: null,
        },
      });
      expect(service.isRunning(source.id)).toBe(false);
    });

    it('fails the run when the stored selectors are incomplete', async () => {
      const result = await service.runSource({ ...record, selectors: { container: '.post' } });

      expect(result.status).toBe('failed');
      expect(result.error).toContain('Invalid selectors configuration');
      expect(global.fetch).not.toHaveBeenCalled();
    });

    it('refuses to start a second run of the same source', async () => {
      prisma.announcement.findUnique.mockResolvedValue(null);
      let release: () => void = () => undefined;
      jest.spyOn(global, 'fetch').mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            release = () => resolve(new Response(html, { status: 200 }));
          }),
      );

      const first = service.runSource(record);
      await new Promise((resolve) => setImmediate(resolve));

      expect(service.isRunning(source.id)).toBe(true);
      await expect(service.runSource(record)).rejects.toBeInstanceOf(ConflictException);

      release();
      await expect(first).resolves.toEqual(expect.objectContaining({ status: 'success' }));
    });
  });

  describe('scrapeAll', () => {
    it('scrapes only enabled sources and keeps going after a failure', async () => {
      prisma.scraperSource.findMany.mockResolvedValue([
        { ...record, id: 'broken', url: 'https://broken.example.com/' },
        record,
      ]);
      prisma.announcement.findUnique.mockResolvedValue(null);
      jest.spyOn(global, 'fetch').mockImplementation(async (url) =>
        String(url).includes('broken')
          ? new Response('', { status: 500 })
          : new Response(html, { status: 200 }),
      );

      const results = await service.scrapeAll();

      expect(prisma.scraperSource.findMany).toHaveBeenCalledWith({
        where: { enabled: true },
        orderBy: { createdAt: 'asc' },
      });
      expect(results.map((result) => [result.source, result.status])).toEqual([
        ['broken', 'failed'],
        [source.id, 'success'],
      ]);
    });
  });
});
