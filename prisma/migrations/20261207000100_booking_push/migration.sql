CREATE TABLE "BookingPushDestination" (
  "bookingId" UUID NOT NULL REFERENCES "Booking"("id") ON DELETE CASCADE,
  "endpoint" TEXT NOT NULL,
  "p256dh" TEXT NOT NULL,
  "auth" TEXT NOT NULL,
  PRIMARY KEY ("bookingId", "endpoint")
);
