export interface ScraperSource {
  id: string;
  faculty: string;
  url: string;
  maxPages: number;
  selectors: {
    container: string;
    title: string;
    date: string;
    description: string;
    image: string;
    nextPage: string;
  };
}

export const SCRAPER_SOURCES: ScraperSource[] = [
  {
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
  },
];