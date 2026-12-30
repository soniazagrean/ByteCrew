-- CreateEnum
CREATE TYPE "DocumentReportReason" AS ENUM ('spam', 'inappropriate', 'copyright', 'wrong_course', 'corrupted_file', 'other');

-- CreateEnum
CREATE TYPE "DocumentReportStatus" AS ENUM ('open', 'resolved');

-- AlterTable
ALTER TABLE "Document" ADD COLUMN     "flaggedAt" TIMESTAMP(3),
ADD COLUMN     "reportCount" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "DocumentFavorite" (
    "userId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentFavorite_pkey" PRIMARY KEY ("userId","documentId")
);

-- CreateTable
CREATE TABLE "DocumentRating" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocumentRating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentReport" (
    "id" TEXT NOT NULL,
    "documentId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reason" "DocumentReportReason" NOT NULL,
    "details" TEXT,
    "status" "DocumentReportStatus" NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DocumentFavorite_documentId_idx" ON "DocumentFavorite"("documentId");

-- CreateIndex
CREATE INDEX "DocumentFavorite_userId_createdAt_idx" ON "DocumentFavorite"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "DocumentRating_documentId_idx" ON "DocumentRating"("documentId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentRating_userId_documentId_key" ON "DocumentRating"("userId", "documentId");

-- CreateIndex
CREATE INDEX "DocumentReport_status_createdAt_idx" ON "DocumentReport"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentReport_documentId_reporterId_key" ON "DocumentReport"("documentId", "reporterId");

-- CreateIndex
CREATE INDEX "Document_flaggedAt_idx" ON "Document"("flaggedAt");

-- AddForeignKey
ALTER TABLE "DocumentFavorite" ADD CONSTRAINT "DocumentFavorite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentFavorite" ADD CONSTRAINT "DocumentFavorite_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRating" ADD CONSTRAINT "DocumentRating_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentRating" ADD CONSTRAINT "DocumentRating_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentReport" ADD CONSTRAINT "DocumentReport_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentReport" ADD CONSTRAINT "DocumentReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
