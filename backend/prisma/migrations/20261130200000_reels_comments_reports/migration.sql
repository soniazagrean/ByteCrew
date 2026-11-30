-- CreateEnum
CREATE TYPE "ReelReportReason" AS ENUM ('spam', 'harassment', 'hate_speech', 'nudity', 'violence', 'self_harm', 'misinformation', 'copyright', 'other');

-- CreateEnum
CREATE TYPE "ReelReportStatus" AS ENUM ('open', 'resolved');

-- AlterEnum
ALTER TYPE "ReelStatus" ADD VALUE 'hidden';

-- AlterTable
ALTER TABLE "Reel" ADD COLUMN     "flaggedAt" TIMESTAMP(3),
ADD COLUMN     "reportCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "ReelComment" (
    "id" TEXT NOT NULL,
    "reelId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReelComment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReelReport" (
    "id" TEXT NOT NULL,
    "reelId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" "ReelReportReason" NOT NULL,
    "details" TEXT,
    "status" "ReelReportStatus" NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReelReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ReelComment_reelId_createdAt_idx" ON "ReelComment"("reelId", "createdAt");

-- CreateIndex
CREATE INDEX "ReelComment_authorId_idx" ON "ReelComment"("authorId");

-- CreateIndex
CREATE INDEX "ReelReport_status_createdAt_idx" ON "ReelReport"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ReelReport_reelId_reporterId_key" ON "ReelReport"("reelId", "reporterId");

-- CreateIndex
CREATE INDEX "Reel_flaggedAt_idx" ON "Reel"("flaggedAt");

-- AddForeignKey
ALTER TABLE "ReelComment" ADD CONSTRAINT "ReelComment_reelId_fkey" FOREIGN KEY ("reelId") REFERENCES "Reel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReelReport" ADD CONSTRAINT "ReelReport_reelId_fkey" FOREIGN KEY ("reelId") REFERENCES "Reel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

