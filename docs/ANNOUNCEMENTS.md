# Announcements Scraper

Implemented in BYT-98.

## Overview

The scraper collects public student announcements from
faculty websites, normalizes their content and stores
the results in PostgreSQL using Prisma.

## Technology

- Node.js
- TypeScript
- NestJS
- Cheerio
- PostgreSQL
- Prisma

## Configured sources

| Source ID | Faculty | Website |
|---|---|---|
| ubb-fmi-students | FMI | https://www.cs.ubbcluj.ro/anunturi/anunturi-studenti/ |

Source configurations are defined in:

backend/src/announcements/scraper/scraper-sources.config.ts

Each configuration contains the source URL, faculty,
CSS selectors and maximum number of pages to fetch.

## Scraping pipeline

1. Fetch the source HTML using the native fetch API.
2. Parse announcements using Cheerio and CSS selectors.
3. Normalize titles, descriptions, URLs and dates.
4. Follow pagination links within the configured source.
5. Calculate a SHA-256 content hash.
6. Create or update announcements in PostgreSQL.

## HTML selectors

| Field | Selector |
|---|---|
| Announcement container | .post-wrap .post |
| Title and URL | h2.title a |
| Publication date | .postmeta-primary .meta_date |
| Description | .entry |
| Image | .thumbnail_container img |
| Next page | .alignleft a |

## Database

The Announcement model stores:

- id
- title
- description
- url
- faculty
- source
- imageUrl
- publishedAt
- contentHash
- createdAt
- updatedAt

The URL is unique and is used to prevent duplicate records.

The content hash detects changes to announcement content.
Unchanged records are not rewritten.

## Running locally

Start PostgreSQL:

```powershell
docker compose -f infra/docker/docker-compose.dev.yml up -d postgres
```

Configure the local database connection:

```powershell
$env:DATABASE_URL="postgresql://app:app@localhost:5433/studentapp"
```

Apply migrations and generate Prisma Client:

```powershell
npx.cmd prisma migrate deploy --schema backend/prisma/schema.prisma
npx.cmd prisma generate --schema backend/prisma/schema.prisma
```

Build and run the scraper:

```powershell
npm.cmd run build -w backend
npm.cmd run scrape:announcements -w backend
```

## Request limits and error handling

- Maximum three pages per source per run.
- One-second delay between page requests.
- Fifteen-second timeout per HTTP request.
- Redirects are rejected.
- Pagination is restricted to the configured source.
- Invalid announcement entries are skipped.
- HTTP failures and invalid page structures are reported.

## Testing

Run scraper unit tests:

```powershell
npm.cmd test -w backend -- --runInBand scraper
```

26 automated tests cover:

- HTML parsing.
- Date validation.
- URL normalization.
- Content hashing.
- Pagination link extraction.
- Announcement creation and updates.
- Duplicate prevention.
- HTTP error handling.
- Invalid HTML structure detection.

## Real-data verification

Tested on December 2, 2026.

| Metric | First run | Second run |
|---|---:|---:|
| Pages fetched | 3 | 3 |
| Announcements found | 30 | 30 |
| Created | 30 | 0 |
| Updated | 0 | 0 |
| Unchanged | 0 | 30 |
| Skipped | 0 | 0 |

PostgreSQL verification confirmed 30 stored announcements
and zero duplicate URLs.

All 42 backend test suites passed, with 354 successful tests
and zero failures.

## Limitations and future work

Currently one faculty source is configured.

The parser expects dates in DD.MM.YYYY format.
Additional date formats may require parser extensions.

The scraper is triggered manually and is intended for
sequential execution.

Periodic scheduling, admin-managed sources, bookmarks
and notifications are outside the current ticket.

Automated access rules should be reviewed before enabling
periodic scraping.

The paginated announcements REST API is handled in BYT-102.