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

The paginated announcements REST API is documented below.

---

# Announcements REST API

Implemented in BYT-102.

## Authentication

The endpoint requires a valid JWT access token.

Authorization: Bearer <accessToken>

See AUTH.md for authentication details.

## Endpoint

GET /announcements

Returns a paginated list of stored announcements.

## Query parameters

| Parameter | Type | Default | Description |
|---|---|---|---|
| page | integer | 1 | Page number, between 1 and 100000 |
| limit | integer | 10 | Results per page, between 1 and 100 |
| keyword | string | - | Search title and description |
| faculty | string | - | Exact faculty match, case-insensitive |
| dateFrom | YYYY-MM-DD | - | Minimum publication date |
| dateTo | YYYY-MM-DD | - | Maximum publication date |

All parameters are optional.

Keyword matching is case-insensitive but not necessarily
accent-insensitive.

Keyword and faculty values are trimmed.

Date boundaries are inclusive.

Filters can be combined.

## Request examples

GET /announcements

GET /announcements?page=2&limit=10

GET /announcements?keyword=Hackathon

GET /announcements?faculty=FMI

GET /announcements?dateFrom=2026-11-01&dateTo=2026-12-02

GET /announcements?faculty=FMI&keyword=Hackathon&limit=5

## Example response

```json
{
  "data": [
    {
      "id": "announcement-id",
      "title": "Hermes Hackathon 2026",
      "description": "Programming competition",
      "url": "https://www.cs.ubbcluj.ro/hermes-hackathon-2026/",
      "faculty": "FMI",
      "source": "ubb-fmi-students",
      "imageUrl": null,
      "publishedAt": "2026-11-28"
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 1,
    "totalPages": 1,
    "hasNextPage": false,
    "hasPreviousPage": false
  }
}
```

## Pagination behavior

Results are ordered by publication date descending,
with ID as a deterministic secondary ordering field.

Pages outside the available range return an empty data
array while preserving pagination metadata.

Searches without matches return total and totalPages
equal to zero.

The database count and page results are obtained using
a Repeatable Read transaction.

## Validation

- Page and limit must be positive integers within their bounds.
- Keyword length must not exceed 200 characters.
- Faculty length must not exceed 100 characters.
- Dates must use valid YYYY-MM-DD calendar dates.
- dateFrom must not be later than dateTo.
- Unknown query parameters are rejected.

## HTTP status codes

- 200: Successful request.
- 400: Invalid query parameters or date interval.
- 401: Missing, invalid or expired access token.

## Frontend integration

Shared TypeScript contracts are available in:

frontend/types/announcement.ts

- Announcement
- AnnouncementQuery
- AnnouncementPagination
- PaginatedAnnouncementsResponse

The frontend should reset the current page to 1 when
filters change.

## Manual verification

Verified against 30 real announcements imported from
the FMI website.

- 16 functional HTTP checks passed.
- 11 validation and authentication checks passed.
- No overlapping announcements between the first two pages.

## Scope

The endpoint reads previously scraped announcements from
PostgreSQL. It does not trigger live scraping requests.

Bookmarks, notifications, automatic scraping schedules
and frontend UI are outside BYT-102.