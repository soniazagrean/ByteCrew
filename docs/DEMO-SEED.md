# Demo Database Seed - BYT-53

## Overview

The demo seed populates a dedicated local PostgreSQL database
with fictional data for demonstrating the CampusPulse application.

It is intended for local development and project demonstrations.

## Setup

Run the following commands from the repository root.

Start PostgreSQL:

```powershell
docker compose -f infra/docker/docker-compose.dev.yml up -d postgres
```

Create the dedicated demo database if it does not already exist:

```powershell
docker exec studentapp-postgres createdb -U app studentapp_demo
```

Configure the database and apply migrations:

```powershell
$env:DATABASE_URL="postgresql://app:app@localhost:5433/studentapp_demo"

npm.cmd ci
npx.cmd prisma migrate deploy --schema backend/prisma/schema.prisma
npx.cmd prisma generate --schema backend/prisma/schema.prisma
```

## Run the seed

```powershell
$env:SEED_DEMO="1"

$env:DEMO_STUDENT_PASSWORD = Read-Host "Demo student password"
$env:DEMO_ADMIN_PASSWORD = Read-Host "Demo administrator password"

npm.cmd run seed:demo -w backend
```

Use different fictional passwords for students and administrators.
Passwords must contain at least 12 characters and must not exceed
72 UTF-8 bytes.

Passwords are not hardcoded in the seed script.
They are stored in the database as bcrypt hashes.

## Demo accounts

| Email | Role |
| --- | --- |
| bytecrew.demo.student1@stud.ubbcluj.ro | Student |
| bytecrew.demo.student2@stud.ubbcluj.ro | Student |
| bytecrew.demo.admin@stud.ubbcluj.ro | Administrator |

All three accounts have verified email addresses.

## Seeded data

| Entity | Initial count |
| --- | ---: |
| Users | 3 |
| User settings | 2 |
| Notification preferences | 2 |
| Expenses | 12 |
| Monthly budgets | 2 |
| GPA semesters | 2 |
| Announcements | 5 |
| Announcement bookmarks | 3 |
| Discounts | 5 |
| Events | 8 |
| Event RSVPs | 4 |
| Chat conversations | 1 |
| Chat messages | 2 |
| Notifications | 4 |
| Total | 55 |

The events include six approved and two pending submissions.

## Safety and repeatability

- Explicit SEED_DEMO=1 opt-in is required.
- Production mode is rejected.
- The database must be hosted locally and named studentapp_demo.
- Deterministic identifiers prevent duplicate demo records.
- Existing records are preserved.
- Database writes are performed in a transaction.
- Repeating the seed in the same month does not create duplicates.
- No database reset or destructive cleanup is performed.
- No external email, push notification, or AI requests are
  performed by the seed script.

## Limitations

Documents and reels are not seeded because they require
actual uploaded media and valid storage references.

Announcements, events and discounts are fictional.
Announcement links point to the faculty announcement category,
not individual real articles.

Initial dates are relative to the first seed execution.
Existing dates, passwords and other records are not overwritten
by subsequent executions.

A new monthly budget can be created when the seed is run
in a new calendar month.

## Verification

The following checks were performed locally:

- All 23 Prisma migrations applied successfully.
- Prisma Client generated successfully.
- Initial seed created 55 records.
- Second seed created zero additional records.
- PostgreSQL queries confirmed three users, eight events
  and four RSVPs.
- Bcrypt password verification passed for all three accounts.
- HTTP login succeeded for all three demo accounts.
- Backend build, typecheck and lint passed.
- All 67 backend test suites passed, with 552 tests passing,
  two skipped and one TODO.

Jest reported an open-handle warning after completing the suites.

The seed is local-only and does not populate the deployed
production database.
