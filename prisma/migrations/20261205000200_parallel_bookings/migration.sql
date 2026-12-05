ALTER TABLE "Business" ADD COLUMN "boxCount" INTEGER NOT NULL DEFAULT 2 CHECK ("boxCount" BETWEEN 2 AND 3);
ALTER TABLE "Service" ADD COLUMN "dailyLimit" INTEGER CHECK ("dailyLimit" > 0);
UPDATE "Service" SET "dailyLimit" = 2 WHERE "name" ILIKE '%керамик%';
ALTER TABLE "Booking" ADD COLUMN "boxNumber" INTEGER NOT NULL DEFAULT 1 CHECK ("boxNumber" BETWEEN 1 AND 3);
ALTER TABLE "Booking" DROP CONSTRAINT booking_has_no_overlap;
ALTER TABLE "Booking" ADD CONSTRAINT booking_has_no_overlap EXCLUDE USING gist (
  "businessId" WITH =, "boxNumber" WITH =, tstzrange("startsAt", "endsAt", '[)') WITH &&
) WHERE ("status" <> 'CANCELLED');
