BEGIN;

CREATE TYPE "BookingStatus" AS ENUM ('HELD', 'PENDING', 'CONFIRMED', 'CANCELLED', 'DONE');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'PAID', 'CANCELLED');

CREATE TABLE "Owner" (
  "id" UUID PRIMARY KEY,
  "email" TEXT NOT NULL UNIQUE,
  "passwordHash" TEXT NOT NULL,
  "consentAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Session" (
  "tokenHash" TEXT PRIMARY KEY,
  "ownerId" UUID NOT NULL REFERENCES "Owner"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "Session_expiresAt_idx" ON "Session" ("expiresAt");

CREATE TABLE "Business" (
  "id" UUID PRIMARY KEY,
  "ownerId" UUID UNIQUE REFERENCES "Owner"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "slug" TEXT NOT NULL UNIQUE,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "address" TEXT NOT NULL DEFAULT '',
  "phone" TEXT NOT NULL DEFAULT '',
  "email" TEXT NOT NULL DEFAULT '',
  "timezone" TEXT NOT NULL DEFAULT 'Europe/Moscow',
  "demo" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "Service" (
  "id" UUID PRIMARY KEY,
  "businessId" UUID NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "durationMin" INTEGER NOT NULL,
  "priceRub" INTEGER NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE ("id", "businessId"),
  CONSTRAINT service_values_valid CHECK ("durationMin" > 0 AND "priceRub" >= 0)
);
CREATE INDEX "Service_businessId_active_createdAt_idx" ON "Service" ("businessId", "active", "createdAt");

CREATE TABLE "WorkingHour" (
  "businessId" UUID NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "weekday" INTEGER NOT NULL,
  "opens" TEXT NOT NULL,
  "closes" TEXT NOT NULL,
  PRIMARY KEY ("businessId", "weekday"),
  CONSTRAINT working_hour_valid CHECK ("weekday" BETWEEN 1 AND 7 AND "opens" < "closes")
);

CREATE TABLE "ScheduleException" (
  "businessId" UUID NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "date" TEXT NOT NULL,
  PRIMARY KEY ("businessId", "date")
);

CREATE TABLE "Booking" (
  "id" UUID PRIMARY KEY,
  "businessId" UUID NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "serviceId" UUID NOT NULL,
  "clientName" TEXT,
  "clientPhone" TEXT,
  "accessHash" TEXT NOT NULL UNIQUE,
  "startsAt" TIMESTAMPTZ(3) NOT NULL,
  "endsAt" TIMESTAMPTZ(3) NOT NULL,
  "status" "BookingStatus" NOT NULL DEFAULT 'CONFIRMED',
  "holdExpiresAt" TIMESTAMP(3),
  "consentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY ("serviceId", "businessId") REFERENCES "Service"("id", "businessId") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT booking_positive_duration CHECK ("startsAt" < "endsAt")
);
CREATE INDEX "Booking_businessId_startsAt_idx" ON "Booking" ("businessId", "startsAt");

CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE "Booking" ADD CONSTRAINT booking_has_no_overlap EXCLUDE USING gist (
  "businessId" WITH =, tstzrange("startsAt", "endsAt", '[)') WITH &&
) WHERE ("status" <> 'CANCELLED');

CREATE TABLE "Media" (
  "id" UUID PRIMARY KEY,
  "businessId" UUID NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "kind" TEXT NOT NULL,
  "bytes" BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Media_businessId_kind_idx" ON "Media" ("businessId", "kind");

CREATE TABLE "Subscription" (
  "businessId" UUID PRIMARY KEY REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "currentPeriodEnd" TIMESTAMP(3) NOT NULL
);

CREATE TABLE "Payment" (
  "id" UUID PRIMARY KEY,
  "businessId" UUID NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "providerId" TEXT UNIQUE,
  "amountRub" INTEGER NOT NULL,
  "periodDays" INTEGER NOT NULL,
  "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
  "method" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "paidAt" TIMESTAMP(3)
);
CREATE INDEX "Payment_businessId_createdAt_idx" ON "Payment" ("businessId", "createdAt");

CREATE TABLE "Audit" (
  "id" UUID PRIMARY KEY,
  "businessId" UUID NOT NULL REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "action" TEXT NOT NULL,
  "objectId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Audit_businessId_createdAt_idx" ON "Audit" ("businessId", "createdAt");

CREATE TABLE "RateLimit" (
  "key" TEXT PRIMARY KEY,
  "count" INTEGER NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "RateLimit_expiresAt_idx" ON "RateLimit" ("expiresAt");

COMMIT;
