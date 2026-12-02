BEGIN;

ALTER TABLE "Business" ADD COLUMN "renewalEmail" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "RenewalNotice" ADD COLUMN "channel" TEXT NOT NULL DEFAULT 'telegram';
ALTER TABLE "RenewalNotice" ALTER COLUMN "channel" DROP DEFAULT;
ALTER TABLE "RenewalNotice" DROP CONSTRAINT "RenewalNotice_pkey",
  ADD PRIMARY KEY ("businessId", "periodEnd", "channel");

CREATE TABLE "PushDestination" (
  "endpoint" TEXT PRIMARY KEY,
  "businessId" UUID NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "PushDestination_businessId_idx" ON "PushDestination" ("businessId");

COMMIT;
