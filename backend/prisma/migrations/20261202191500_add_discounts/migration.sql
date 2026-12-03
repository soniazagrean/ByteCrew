-- CreateEnum
CREATE TYPE "DiscountCategory" AS ENUM ('FOOD', 'TECH', 'TRANSPORT', 'ENTERTAINMENT', 'BOOKS', 'FITNESS', 'SERVICES', 'OTHER');

-- CreateTable
CREATE TABLE "discounts" (
                             "id" TEXT NOT NULL,
                             "title" TEXT NOT NULL,
                             "partner" TEXT NOT NULL,
                             "category" "DiscountCategory" NOT NULL,
                             "percentage" INTEGER NOT NULL,
                             "promo_code" TEXT,
                             "location" TEXT,
                             "expires_at" TIMESTAMP(3) NOT NULL,
                             "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
                             "updated_at" TIMESTAMP(3) NOT NULL,

                             CONSTRAINT "discounts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "discounts_category_idx" ON "discounts"("category");

-- CreateIndex
CREATE INDEX "discounts_expires_at_idx" ON "discounts"("expires_at");

-- CreateIndex
CREATE INDEX "discounts_partner_idx" ON "discounts"("partner");
CREATE INDEX "discounts_partner_idx" ON "discounts"("partner");
