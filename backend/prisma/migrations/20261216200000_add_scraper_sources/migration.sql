-- CreateEnum
CREATE TYPE "ScraperRunStatus" AS ENUM ('running', 'success', 'failed');

-- CreateTable
CREATE TABLE "ScraperSource" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "faculty" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "maxPages" INTEGER NOT NULL DEFAULT 3,
    "selectors" JSONB NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastRunAt" TIMESTAMP(3),
    "lastRunStatus" "ScraperRunStatus",
    "lastRunError" TEXT,
    "lastRunFound" INTEGER,
    "lastRunCreated" INTEGER,
    "lastRunUpdated" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ScraperSource_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ScraperSource_url_key" ON "ScraperSource"("url");

INSERT INTO "ScraperSource" ("id", "name", "faculty", "url", "maxPages", "selectors", "enabled", "updatedAt")
VALUES (
    'ubb-fmi-students',
    'Anunțuri studenți FMI',
    'FMI',
    'https://www.cs.ubbcluj.ro/anunturi/anunturi-studenti/',
    3,
    '{"container": ".post-wrap .post", "title": "h2.title a", "date": ".postmeta-primary .meta_date", "description": ".entry", "image": ".thumbnail_container img", "nextPage": ".alignleft a"}'::jsonb,
    true,
    CURRENT_TIMESTAMP
);
