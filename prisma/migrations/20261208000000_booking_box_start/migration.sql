BEGIN;
ALTER TABLE "Booking" ADD COLUMN "boxStartsAt" TIMESTAMPTZ(3);
ALTER TABLE "Booking"
  DROP CONSTRAINT booking_has_no_overlap,
  ADD CONSTRAINT booking_box_starts_before_arrival CHECK ("boxStartsAt" <= "startsAt"),
  ADD CONSTRAINT booking_has_no_overlap EXCLUDE USING gist (
    "businessId" WITH =, "boxNumber" WITH =, tstzrange(COALESCE("boxStartsAt", "startsAt"), "endsAt", '[)') WITH &&
  ) WHERE ("status" <> 'CANCELLED');
COMMIT;
