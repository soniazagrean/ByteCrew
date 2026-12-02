import { PrismaService } from '../../database/prisma.service';
import { ScraperEngineService } from './scraper-engine.service';
import { SCRAPER_SOURCES } from './scraper-sources.config';
import { parseAnnouncements } from './announcement-parser';

describe('ScraperEngineService', () => {
  let service: ScraperEngineService;

  const source = {
    ...SCRAPER_SOURCES[0],
    maxPages: 1,
  };

  const prisma = {
    announcement: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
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
});