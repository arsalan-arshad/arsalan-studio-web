import {
  isCalendarConfigured,
  meetupHoursConfig,
} from "@/lib/agent-config";
import type { BookRequest } from "@/lib/agent-validate";
import {
  findMatchingSlot,
  generateWorkingSlots,
  type BusyInterval,
  type MeetupSlot,
} from "@/lib/calendar-availability";
import {
  CalendarApiError,
  CalendarNotConfiguredError,
  createMeetupEvent,
  queryCalendarBusy,
} from "@/lib/google-calendar";
import { notifyMeetupBooking } from "@/lib/mail";
import { notifyMeetupBookingStaff } from "@/lib/notifications";
import { prisma } from "@/lib/prisma";
import { resolveVisitorTimeZone } from "@/lib/agent-validate";

export type AvailabilityResult =
  | {
      configured: true;
      timeZone: string;
      hostTimeZone: string;
      slots: MeetupSlot[];
    }
  | {
      configured: false;
      timeZone: string;
      hostTimeZone: string;
      slots: [];
      message: string;
    };

const UNCONFIGURED_MESSAGE =
  "Meetup booking is not connected in this environment yet. Send a brief on the contact page and I will reply from there.";

async function loadBusy(now: Date): Promise<BusyInterval[]> {
  const config = meetupHoursConfig();
  const timeMax = new Date(
    now.getTime() + config.horizonDays * 24 * 60 * 60 * 1000,
  );
  return queryCalendarBusy({ timeMin: now, timeMax });
}

async function loadBookedBusy(): Promise<BusyInterval[]> {
  try {
    const rows = await prisma.meetupBooking.findMany({
      where: {
        status: "CONFIRMED",
        endAt: { gt: new Date() },
      },
      select: { startAt: true, endAt: true },
    });
    return rows.map((row) => ({
      start: row.startAt.toISOString(),
      end: row.endAt.toISOString(),
    }));
  } catch (err) {
    console.error("[meetup] prisma busy lookup failed", err);
    return [];
  }
}

export async function listMeetupAvailability(
  visitorTimeZoneRaw: string | undefined,
  now = new Date(),
): Promise<AvailabilityResult> {
  const timeZone = resolveVisitorTimeZone(visitorTimeZoneRaw);
  const hostTimeZone = meetupHoursConfig().timeZone;
  if (!isCalendarConfigured()) {
    return {
      configured: false,
      timeZone,
      hostTimeZone,
      slots: [],
      message: UNCONFIGURED_MESSAGE,
    };
  }

  const [calendarBusy, bookedBusy] = await Promise.all([
    loadBusy(now),
    loadBookedBusy(),
  ]);
  const slots = generateWorkingSlots({
    now,
    visitorTimeZone: timeZone,
    busy: [...calendarBusy, ...bookedBusy],
  });
  return { configured: true, timeZone, hostTimeZone, slots };
}

export type BookMeetupResult =
  | {
      ok: true;
      bookingId: string | null;
      start: string;
      end: string;
      label: string;
      meetLink: string | null;
      htmlLink: string | null;
    }
  | { ok: false; status: number; error: string };

export async function bookMeetup(
  input: BookRequest,
  now = new Date(),
): Promise<BookMeetupResult> {
  if (!isCalendarConfigured()) {
    return { ok: false, status: 503, error: UNCONFIGURED_MESSAGE };
  }

  const visitorTimeZone = resolveVisitorTimeZone(input.timezone);
  const availability = await listMeetupAvailability(visitorTimeZone, now);
  if (!availability.configured) {
    return { ok: false, status: 503, error: availability.message };
  }

  const slot = findMatchingSlot(input.start, availability.slots);
  if (!slot) {
    return {
      ok: false,
      status: 409,
      error: "That slot is no longer available. Please pick another time.",
    };
  }

  const start = new Date(slot.start);
  const end = new Date(slot.end);
  const hostTimeZone = meetupHoursConfig().timeZone;

  let event;
  try {
    event = await createMeetupEvent({
      name: input.name,
      email: input.email.toLowerCase(),
      topic: input.topic,
      start,
      end,
      visitorTimeZone,
      hostTimeZone,
    });
  } catch (err) {
    if (err instanceof CalendarNotConfiguredError) {
      return { ok: false, status: 503, error: UNCONFIGURED_MESSAGE };
    }
    if (err instanceof CalendarApiError) {
      console.error("[meetup] calendar insert failed", err);
      return {
        ok: false,
        status: 502,
        error: "Could not create the calendar invite. Please try another slot or use the contact form.",
      };
    }
    throw err;
  }

  let bookingId: string | null = null;
  try {
    const row = await prisma.meetupBooking.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        topic: input.topic,
        startAt: start,
        endAt: end,
        visitorTimezone: visitorTimeZone,
        meetLink: event.meetLink ?? null,
        calendarEventId: event.eventId,
        status: "CONFIRMED",
      },
    });
    bookingId = row.id;
  } catch (err) {
    console.error("[meetup] prisma save failed", err);
  }

  try {
    await notifyMeetupBooking({
      name: input.name,
      email: input.email.toLowerCase(),
      topic: input.topic,
      startLabel: slot.hostLabel,
      visitorLabel: slot.label,
      meetLink: event.meetLink,
    });
  } catch (err) {
    console.error("[meetup] email failed", err);
  }

  try {
    await notifyMeetupBookingStaff({
      name: input.name,
      topic: input.topic,
    });
  } catch (err) {
    console.error("[meetup] staff notification failed", err);
  }

  return {
    ok: true,
    bookingId,
    start: slot.start,
    end: slot.end,
    label: slot.label,
    meetLink: event.meetLink ?? null,
    htmlLink: event.htmlLink ?? null,
  };
}
