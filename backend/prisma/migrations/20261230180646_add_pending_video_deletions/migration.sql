-- CreateTable
CREATE TABLE "PendingVideoDeletion" (
    "videoKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAttemptAt" TIMESTAMP(3),

    CONSTRAINT "PendingVideoDeletion_pkey" PRIMARY KEY ("videoKey")
);
