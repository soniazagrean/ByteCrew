import { createHash } from 'node:crypto';

export function normalizeUrl(
  value: string,
  baseUrl: string,
): string {
  const url = new URL(value, baseUrl);

  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Unsupported URL protocol.');
  }

  url.hash = '';

  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith('utm_')) {
      url.searchParams.delete(key);
    }
  }

  return url.toString();
}

export function createContentHash(
  title: string,
  date: Date,
  url: string,
  description: string | null,
  imageUrl: string | null,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        title,
        date.toISOString(),
        url,
        description,
        imageUrl,
      ]),
    )
    .digest('hex');
}