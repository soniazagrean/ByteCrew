-- CreateEnum
CREATE TYPE "AppLanguage" AS ENUM ('ro', 'en');

-- CreateEnum
CREATE TYPE "AppTheme" AS ENUM ('light', 'dark');

-- CreateTable
CREATE TABLE "UserSettings" (
    "userId" TEXT NOT NULL,
    "language" "AppLanguage" NOT NULL DEFAULT 'ro',
    "theme" "AppTheme" NOT NULL DEFAULT 'light',
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
