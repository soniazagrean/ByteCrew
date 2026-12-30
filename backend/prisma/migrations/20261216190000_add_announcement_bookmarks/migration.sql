-- CreateTable
CREATE TABLE "AnnouncementBookmark" (
    "userId" TEXT NOT NULL,
    "announcementId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AnnouncementBookmark_pkey" PRIMARY KEY ("userId","announcementId")
);

-- CreateIndex
CREATE INDEX "AnnouncementBookmark_announcementId_idx" ON "AnnouncementBookmark"("announcementId");

-- CreateIndex
CREATE INDEX "AnnouncementBookmark_userId_createdAt_idx" ON "AnnouncementBookmark"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "AnnouncementBookmark" ADD CONSTRAINT "AnnouncementBookmark_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AnnouncementBookmark" ADD CONSTRAINT "AnnouncementBookmark_announcementId_fkey" FOREIGN KEY ("announcementId") REFERENCES "Announcement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
