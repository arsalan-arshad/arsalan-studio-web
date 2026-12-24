-- CreateTable
CREATE TABLE "MeetupBooking" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "topic" TEXT NOT NULL,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "visitorTimezone" TEXT NOT NULL,
    "meetLink" TEXT,
    "calendarEventId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MeetupBooking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MeetupBooking_startAt_idx" ON "MeetupBooking"("startAt");

-- CreateIndex
CREATE INDEX "MeetupBooking_email_createdAt_idx" ON "MeetupBooking"("email", "createdAt");

-- CreateIndex
CREATE INDEX "MeetupBooking_status_endAt_idx" ON "MeetupBooking"("status", "endAt");
