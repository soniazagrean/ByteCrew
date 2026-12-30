export interface ScraperSelectors {
  container: string;
  title: string;
  date: string;
  description: string;
  image: string;
  nextPage: string;
}

export interface ScraperSource {
  id: string;
  faculty: string;
  url: string;
  maxPages: number;
  selectors: ScraperSelectors;
}

export const SELECTOR_KEYS: (keyof ScraperSelectors)[] = [
  'container',
  'title',
  'date',
  'description',
  'image',
  'nextPage',
];

export const FMI_STUDENTS_SOURCE: ScraperSource = {
  id: 'ubb-fmi-students',
  faculty: 'FMI',
  url: 'https://www.cs.ubbcluj.ro/anunturi/anunturi-studenti/',
  maxPages: 3,
  selectors: {
    container: '.post-wrap .post',
    title: 'h2.title a',
    date: '.postmeta-primary .meta_date',
    description: '.entry',
    image: '.thumbnail_container img',
    nextPage: '.alignleft a',
  },
};

export function parseSelectors(value: unknown): ScraperSelectors {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Invalid selectors configuration.');
  }
  const record = value as Record<string, unknown>;
  const selectors = {} as ScraperSelectors;
  for (const key of SELECTOR_KEYS) {
    const selector = record[key];
    if (typeof selector !== 'string' || selector.trim() === '') {
      throw new Error(`Invalid selectors configuration: "${key}" is missing.`);
    }
    selectors[key] = selector;
  }
  return selectors;
}
