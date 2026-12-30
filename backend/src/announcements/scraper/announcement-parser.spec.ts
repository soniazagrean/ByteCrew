
import {
  parseAnnouncements,
  parsePublishedDate,
  normalizeText,
} from './announcement-parser';
import { FMI_STUDENTS_SOURCE } from './scraper-sources.config';

describe('AnnouncementParser', () => {
  const source = FMI_STUDENTS_SOURCE;

  const html = `
    <div class="post-wrap">
      <div class="post">
        <h2 class="title">
          <a href="/test-announcement/">
            Test announcement &amp; information
          </a>
        </h2>
        <div class="postmeta-primary">
          <span class="meta_date">02.12.2026</span>
        </div>
        <div class="entry">
          <div class="thumbnail_container">
            <img src="/images/test.jpg">
          </div>
          <p>Announcement description.</p>
        </div>
      </div>
    </div>
    <div class="alignleft">
      <a href="/anunturi/anunturi-studenti/page/2/">
        Older announcements
      </a>
    </div>
  `;

  it('extracts announcement fields from HTML', () => {
    const result = parseAnnouncements(
      html,
      source,
      source.url,
    );

    expect(result.announcements).toHaveLength(1);
    expect(result.skipped).toBe(0);

    expect(result.announcements[0]).toMatchObject({
      title: 'Test announcement & information',
      description: 'Announcement description.',
      url: 'https://www.cs.ubbcluj.ro/test-announcement/',
      faculty: 'FMI',
      source: 'ubb-fmi-students',
      imageUrl: 'https://www.cs.ubbcluj.ro/images/test.jpg',
      publishedAt: new Date('2026-12-02T00:00:00.000Z'),
    });

    expect(result.announcements[0].contentHash)
      .toHaveLength(64);
  });

  it('extracts the next page URL', () => {
    const result = parseAnnouncements(
      html,
      source,
      source.url,
    );

    expect(result.nextPageUrl).toBe(
      'https://www.cs.ubbcluj.ro/anunturi/anunturi-studenti/page/2/',
    );
  });

  it('rejects pagination links to external domains', () => {
    const modified = html.replace(
      '/anunturi/anunturi-studenti/page/2/',
      'https://example.com/page/2/',
    );

    const result = parseAnnouncements(
      modified,
      source,
      source.url,
    );

    expect(result.nextPageUrl).toBeNull();
  });

  it('skips announcements with invalid dates', () => {
    const modified = html.replace(
      '02.12.2026',
      '30.02.2026',
    );

    const result = parseAnnouncements(
      modified,
      source,
      source.url,
    );

    expect(result.announcements).toHaveLength(0);
    expect(result.skipped).toBe(1);
  });

  it('skips announcements without titles', () => {
    const modified = html.replace(
      'Test announcement &amp; information',
      '',
    );

    const result = parseAnnouncements(
      modified,
      source,
      source.url,
    );

    expect(result.announcements).toHaveLength(0);
    expect(result.skipped).toBe(1);
  });

  it('supports announcements without images', () => {
    const modified = html.replace(
      '<img src="/images/test.jpg">',
      '',
    );

    const result = parseAnnouncements(
      modified,
      source,
      source.url,
    );

    expect(result.announcements[0].imageUrl).toBeNull();
  });

  it('generates identical hashes for identical content', () => {
    const first = parseAnnouncements(html, source, source.url);
    const second = parseAnnouncements(html, source, source.url);

    expect(first.announcements[0].contentHash).toBe(
      second.announcements[0].contentHash,
    );
  });

  it('changes the hash when content changes', () => {
    const first = parseAnnouncements(html, source, source.url);

    const modified = html.replace(
      'Announcement description.',
      'Updated description.',
    );

    const second = parseAnnouncements(
      modified,
      source,
      source.url,
    );

    expect(first.announcements[0].contentHash).not.toBe(
      second.announcements[0].contentHash,
    );
  });

  it('normalizes whitespace', () => {
    expect(normalizeText('  Hello   world \n test  '))
      .toBe('Hello world test');
  });

  it('parses valid Romanian dates', () => {
    expect(parsePublishedDate('02.12.2026')).toEqual(
      new Date('2026-12-02T00:00:00.000Z'),
    );
  });

  it.each([
    '30.02.2026',
    '31.04.2026',
    '01.13.2026',
    '2026-12-02',
    '',
  ])('rejects invalid date %s', (date) => {
    expect(parsePublishedDate(date)).toBeNull();
  });
});