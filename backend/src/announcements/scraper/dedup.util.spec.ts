import {
  normalizeUrl,
  createContentHash,
} from './dedup.util';

describe('Announcement deduplication', () => {
  const baseUrl = 'https://www.cs.ubbcluj.ro/';

  it('resolves relative URLs', () => {
    expect(normalizeUrl('/announcement/', baseUrl)).toBe(
      'https://www.cs.ubbcluj.ro/announcement/',
    );
  });

  it('removes URL fragments', () => {
    expect(
      normalizeUrl('/announcement/#section', baseUrl),
    ).toBe(
      'https://www.cs.ubbcluj.ro/announcement/',
    );
  });

  it('removes tracking parameters', () => {
    expect(
      normalizeUrl(
        '/announcement/?utm_source=test&utm_medium=email',
        baseUrl,
      ),
    ).toBe(
      'https://www.cs.ubbcluj.ro/announcement/',
    );
  });

  it('preserves meaningful query parameters', () => {
    expect(
      normalizeUrl('/?p=123&utm_source=test', baseUrl),
    ).toBe(
      'https://www.cs.ubbcluj.ro/?p=123',
    );
  });

  it('rejects unsupported URL protocols', () => {
    expect(() =>
      normalizeUrl('javascript:alert(1)', baseUrl),
    ).toThrow();
  });

  it('generates deterministic content hashes', () => {
    const date = new Date('2026-12-02');
    const url = `${baseUrl}announcement/`;

    const first = createContentHash(
      'Title',
      date,
      url,
      'Description',
      null,
    );

    const second = createContentHash(
      'Title',
      date,
      url,
      'Description',
      null,
    );

    expect(first).toBe(second);
    expect(first).toHaveLength(64);
  });
});