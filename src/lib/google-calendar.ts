import {
  googleCalendarClientId,
  googleCalendarClientSecret,
  googleCalendarId,
  googleCalendarRefreshToken,
  isCalendarConfigured,
  organizerEmail,
} from "@/lib/agent-config";
import type { BusyInterval } from "@/lib/calendar-availability";
import { randomUUID } from "crypto";

type TokenCache = { accessToken: string; expiresAt: number };

let tokenCache: TokenCache | null = null;

export class CalendarNotConfiguredError extends Error {
  constructor() {
    super("Google Calendar is not configured");
    this.name = "CalendarNotConfiguredError";
  }
}

export class CalendarApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "CalendarApiError";
    this.status = status;
  }
}

async function fetchAccessToken(): Promise<string> {
  if (!isCalendarConfigured()) throw new CalendarNotConfiguredError();
  const now = Date.now();
  if (tokenCache && tokenCache.expiresAt - 30_000 > now) {
    return tokenCache.accessToken;
  }

  const body = new URLSearchParams({
    client_id: googleCalendarClientId(),
    client_secret: googleCalendarClientSecret(),
    refresh_token: googleCalendarRefreshToken(),
    grant_type: "refresh_token",
  });

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = (await res.json().catch(() => null)) as
    | { access_token?: string; expires_in?: number; error?: string }
    | null;
  if (!res.ok || !data?.access_token) {
    throw new CalendarApiError(
      data?.error || "Could not refresh Google Calendar access",
      res.status || 502,
    );
  }
  tokenCache = {
    accessToken: data.access_token,
    expiresAt: now + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

export async function queryCalendarBusy(opts: {
  timeMin: Date;
  timeMax: Date;
}): Promise<BusyInterval[]> {
  const token = await fetchAccessToken();
  const calendarId = googleCalendarId();
  const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      timeMin: opts.timeMin.toISOString(),
      timeMax: opts.timeMax.toISOString(),
      items: [{ id: calendarId }],
    }),
  });
  const data = (await res.json().catch(() => null)) as
    | {
        calendars?: Record<
          string,
          { busy?: BusyInterval[]; errors?: { reason?: string }[] }
        >;
        error?: { message?: string };
      }
    | null;
  if (!res.ok) {
    throw new CalendarApiError(
      data?.error?.message || "Calendar free/busy lookup failed",
      res.status,
    );
  }
  const calendar = data?.calendars?.[calendarId] ?? data?.calendars?.primary;
  if (calendar?.errors?.length) {
    throw new CalendarApiError(
      calendar.errors[0]?.reason || "Calendar free/busy error",
      502,
    );
  }
  return calendar?.busy ?? [];
}

export type CreatedMeetupEvent = {
  eventId: string;
  htmlLink?: string;
  meetLink?: string;
};

function meetLinkFromEvent(event: {
  hangoutLink?: string;
  conferenceData?: {
    entryPoints?: { entryPointType?: string; uri?: string }[];
  };
}): string | undefined {
  if (event.hangoutLink) return event.hangoutLink;
  const video = event.conferenceData?.entryPoints?.find(
    (entry) => entry.entryPointType === "video" && entry.uri,
  );
  return video?.uri;
}

export async function createMeetupEvent(opts: {
  name: string;
  email: string;
  topic: string;
  start: Date;
  end: Date;
  visitorTimeZone: string;
  hostTimeZone: string;
}): Promise<CreatedMeetupEvent> {
  const token = await fetchAccessToken();
  const calendarId = encodeURIComponent(googleCalendarId());
  const organizer = organizerEmail();
  const description = [
    `Meetup booked via arsalandev.studio`,
    `Visitor: ${opts.name} <${opts.email}>`,
    `Visitor timezone: ${opts.visitorTimeZone}`,
    organizer ? `Studio contact: ${organizer}` : null,
    "",
    opts.topic,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const insert = async () => {
    const url = new URL(
      `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`,
    );
    url.searchParams.set("conferenceDataVersion", "1");
    url.searchParams.set("sendUpdates", "all");
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        summary: `Studio meetup: ${opts.name}`,
        description,
        start: {
          dateTime: opts.start.toISOString(),
          timeZone: opts.hostTimeZone,
        },
        end: {
          dateTime: opts.end.toISOString(),
          timeZone: opts.hostTimeZone,
        },
        attendees: [{ email: opts.email, displayName: opts.name }],
        conferenceData: {
          createRequest: {
            requestId: randomUUID(),
            conferenceSolutionKey: { type: "hangoutsMeet" },
          },
        },
        guestsCanModify: false,
        guestsCanInviteOthers: false,
      }),
    });
    const data = (await res.json().catch(() => null)) as
      | {
          id?: string;
          htmlLink?: string;
          hangoutLink?: string;
          conferenceData?: {
            entryPoints?: { entryPointType?: string; uri?: string }[];
            createRequest?: { status?: { statusCode?: string } };
          };
          error?: { message?: string };
        }
      | null;
    if (!res.ok || !data?.id) {
      throw new CalendarApiError(
        data?.error?.message || "Could not create the calendar event",
        res.status || 502,
      );
    }
    return data;
  };

  let event = await insert();
  let meetLink = meetLinkFromEvent(event);
  if (!meetLink) {
    await new Promise((resolve) => setTimeout(resolve, 800));
    const getUrl = `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(event.id!)}`;
    const res = await fetch(getUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const refreshed = (await res.json().catch(() => null)) as typeof event | null;
    if (res.ok && refreshed) {
      event = refreshed;
      meetLink = meetLinkFromEvent(refreshed);
    }
  }

  return {
    eventId: event.id!,
    htmlLink: event.htmlLink,
    meetLink,
  };
}

export function resetCalendarTokenCacheForTests() {
  tokenCache = null;
}
