import { load } from 'cheerio';
import { ScraperSource } from './scraper-sources.config';
import {
  createContentHash,
  normalizeUrl,
} from './dedup.util';

export interface ScrapedAnnouncement {
  title: string;
  description: string | null;
  url: string;
  faculty: string;
  source: string;
  imageUrl: string | null;
  publishedAt: Date;
  contentHash: string;
}

export interface ParsedPage {
  announcements: ScrapedAnnouncement[];
  nextPageUrl: string | null;
  skipped: number;
}

export function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function parsePublishedDate(value: string): Date | null {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(
    value.trim(),
  );

  if (!match) {
    return null;
  }

  const [, day, month, year] = match;

  const date = new Date(
    `${year}-${month}-${day}T00:00:00.000Z`,
  );

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  if (
    date.getUTCDate() !== Number(day) ||
    date.getUTCMonth() + 1 !== Number(month) ||
    date.getUTCFullYear() !== Number(year)
  ) {
    return null;
  }

  return date;
}

export function parseAnnouncements(
  html: string,
  source: ScraperSource,
  pageUrl: string,
): ParsedPage {
  const $ = load(html);
  const announcements: ScrapedAnnouncement[] = [];

  let skipped = 0;

  $(source.selectors.container).each((_, element) => {
    const post = $(element);

    const titleElement = post
      .find(source.selectors.title)
      .first();

    const title = normalizeText(titleElement.text());
    const href = titleElement.attr('href');

    const rawDate = post
      .find(source.selectors.date)
      .first()
      .text();

    const publishedAt = parsePublishedDate(rawDate);

    if (!title || !href || !publishedAt) {
      skipped++;
      return;
    }

    try {
      const url = normalizeUrl(href, pageUrl);

      const descriptionElement = post
        .find(source.selectors.description)
        .first()
        .clone();

      descriptionElement
        .find('script, style, .thumbnail_container')
        .remove();

      descriptionElement.find('br').replaceWith(' ');
      descriptionElement.find('p, li').append(' ');

      const description =
        normalizeText(descriptionElement.text()) || null;

      const imageHref = post
        .find(source.selectors.image)
        .first()
        .attr('src');

      let imageUrl: string | null = null;

      if (imageHref) {
        try {
          imageUrl = normalizeUrl(imageHref, pageUrl);
        } catch {
          imageUrl = null;
        }
      }

      announcements.push({
        title,
        description,
        url,
        faculty: source.faculty,
        source: source.id,
        imageUrl,
        publishedAt,
        contentHash: createContentHash(
          title,
          publishedAt,
          url,
          description,
          imageUrl,
        ),
      });
    } catch {
      skipped++;
    }
  });

  const nextHref = $(source.selectors.nextPage)
    .first()
    .attr('href');

  let nextPageUrl: string | null = null;

  if (nextHref) {
    try {
      const candidate = new URL(nextHref, pageUrl);
      const sourceUrl = new URL(source.url);

      if (
        candidate.origin === sourceUrl.origin &&
        candidate.pathname.startsWith(
          sourceUrl.pathname,
        )
      ) {
        nextPageUrl = normalizeUrl(
          candidate.toString(),
          pageUrl,
        );
      }
    } catch {
      nextPageUrl = null;
    }
  }

  return {
    announcements,
    nextPageUrl,
    skipped,
  };
}