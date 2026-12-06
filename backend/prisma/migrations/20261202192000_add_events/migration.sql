-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('EVENT', 'HACKATHON', 'SOCIAL_GATHERING', 'WORKSHOP', 'CONFERENCE');

-- CreateTable
CREATE TABLE "events" (
                          "id" TEXT NOT NULL,
                          "title" TEXT NOT NULL,
                          "description" TEXT,
                          "type" "EventType" NOT NULL,
                          "organizer" TEXT,
                          "location" TEXT,
                          "registration_url" TEXT,
                          "starts_at" TIMESTAMP(3) NOT NULL,
                          "ends_at" TIMESTAMP(3),
                          "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                          "updated_at" TIMESTAMP(3) NOT NULL,

                          CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "events_type_starts_at_idx" ON "events"("type", "starts_at");

-- CreateIndex
CREATE INDEX "events_starts_at_idx" ON "events"("starts_at");