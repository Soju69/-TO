ALTER TABLE "Service" ADD COLUMN "fullDay" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Service" SET "fullDay" = true WHERE "name" ILIKE '%керамик%';
