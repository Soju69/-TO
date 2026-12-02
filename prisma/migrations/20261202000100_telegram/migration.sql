BEGIN;

CREATE TABLE "TelegramConnection" (
  "businessId" UUID PRIMARY KEY REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "chatId" TEXT,
  "linkHash" TEXT UNIQUE,
  "linkExpires" TIMESTAMP(3)
);

CREATE TABLE "RenewalNotice" (
  "businessId" UUID NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "periodEnd" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY ("businessId", "periodEnd")
);

COMMIT;
