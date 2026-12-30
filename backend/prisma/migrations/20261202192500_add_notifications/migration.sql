-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('NEW_DISCOUNT', 'NEW_EVENT', 'EVENT_REMINDER', 'NEW_ANNOUNCEMENT', 'REEL_COMMENT', 'BUDGET_ALERT', 'SYSTEM');

-- CreateTable
CREATE TABLE "notifications" (
                                 "id" TEXT NOT NULL,
                                 "user_id" TEXT NOT NULL,
                                 "type" "NotificationType" NOT NULL,
                                 "title" TEXT NOT NULL,
                                 "body" TEXT NOT NULL,
                                 "entity_type" TEXT,
                                 "entity_id" TEXT,
                                 "metadata" JSONB,
                                 "is_read" BOOLEAN NOT NULL DEFAULT false,
                                 "read_at" TIMESTAMP(3),
                                 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

                                 CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
                                            "id" TEXT NOT NULL,
                                            "user_id" TEXT NOT NULL,
                                            "discounts_enabled" BOOLEAN NOT NULL DEFAULT true,
                                            "events_enabled" BOOLEAN NOT NULL DEFAULT true,
                                            "announcements_enabled" BOOLEAN NOT NULL DEFAULT true,
                                            "reels_enabled" BOOLEAN NOT NULL DEFAULT true,
                                            "budget_enabled" BOOLEAN NOT NULL DEFAULT true,
                                            "updated_at" TIMESTAMP(3) NOT NULL,

                                            CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notifications_user_id_is_read_created_at_idx" ON "notifications"("user_id", "is_read", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_user_id_key" ON "notification_preferences"("user_id");

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_preferences" ADD CONSTRAINT "notification_preferences_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;