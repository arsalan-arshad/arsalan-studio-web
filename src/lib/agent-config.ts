/** Visitor assistant + meetup booking limits and env-driven config. */

export const AGENT_LIMITS = {
  maxMessageChars: 2000,
  maxHistoryMessages: 16,
  /** What the model sees of the history, which is less than the API accepts. */
  promptHistoryMessages: 8,
  promptHistoryChars: 4000,
  promptHistoryMessageChars: 1200,
  /** Groq reserves this many tokens per call against the per-minute limit. */
  maxReplyTokens: 800,
  groqMaxAttempts: 3,
  /** Longest single wait before a retry; a longer retry-after fails instead. */
  groqMaxWaitMs: 8_000,
  groqAttemptMs: 12_000,
  groqMinAttemptMs: 2_000,
  /** Ceiling for one visitor message, across every call and retry. */
  groqTotalMs: 20_000,
  maxNameChars: 120,
  maxEmailChars: 200,
  maxTopicChars: 800,
  chatWindowMs: 10 * 60 * 1000,
  chatMaxPerWindow: 20,
  availabilityWindowMs: 10 * 60 * 1000,
  availabilityMaxPerWindow: 30,
  bookWindowMs: 60 * 60 * 1000,
  bookMaxPerWindow: 5,
} as const;

export const HOST_TIMEZONE_DEFAULT = "Asia/Karachi";

export type MeetupHoursConfig = {
  timeZone: string;
  workStart: string;
  workEnd: string;
  /** ISO weekdays: 1 = Monday … 7 = Sunday */
  workDays: number[];
  slotMinutes: number;
  horizonDays: number;
  minNoticeHours: number;
};

function parseHm(raw: string | undefined, fallback: string): string {
  const value = (raw ?? fallback).trim();
  return /^\d{2}:\d{2}$/.test(value) ? value : fallback;
}

function parsePositiveInt(
  raw: string | undefined,
  fallback: number,
  max: number,
): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.floor(n), max);
}

function parseWorkDays(raw: string | undefined): number[] {
  const source = (raw ?? "1,2,3,4,5").trim();
  const days = source
    .split(",")
    .map((part) => Number(part.trim()))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 7);
  return days.length ? [...new Set(days)] : [1, 2, 3, 4, 5];
}

export function groqApiKey(): string {
  return process.env.GROQ_API_KEY?.trim() || "";
}

/**
 * Groq shut down llama-3.3-70b-versatile for free and developer accounts on
 * 2026-08-16 and names this model as its replacement.
 */
export function groqModel(): string {
  return process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-120b";
}

export function isGroqConfigured(): boolean {
  return Boolean(groqApiKey());
}

export function googleCalendarClientId(): string {
  return (
    process.env.GOOGLE_CALENDAR_CLIENT_ID?.trim() ||
    process.env.AUTH_GOOGLE_ID?.trim() ||
    ""
  );
}

export function googleCalendarClientSecret(): string {
  return (
    process.env.GOOGLE_CALENDAR_CLIENT_SECRET?.trim() ||
    process.env.AUTH_GOOGLE_SECRET?.trim() ||
    ""
  );
}

export function googleCalendarRefreshToken(): string {
  return process.env.GOOGLE_CALENDAR_REFRESH_TOKEN?.trim() || "";
}

export function googleCalendarId(): string {
  return process.env.GOOGLE_CALENDAR_ID?.trim() || "primary";
}

export function isCalendarConfigured(): boolean {
  return Boolean(
    googleCalendarClientId() &&
      googleCalendarClientSecret() &&
      googleCalendarRefreshToken(),
  );
}

export function meetupHoursConfig(): MeetupHoursConfig {
  return {
    timeZone: process.env.MEETUP_TIMEZONE?.trim() || HOST_TIMEZONE_DEFAULT,
    workStart: parseHm(process.env.MEETUP_WORK_START, "10:00"),
    workEnd: parseHm(process.env.MEETUP_WORK_END, "18:00"),
    workDays: parseWorkDays(process.env.MEETUP_WORK_DAYS),
    slotMinutes: parsePositiveInt(process.env.MEETUP_SLOT_MINUTES, 30, 120),
    horizonDays: parsePositiveInt(process.env.MEETUP_HORIZON_DAYS, 14, 30),
    minNoticeHours: parsePositiveInt(
      process.env.MEETUP_MIN_NOTICE_HOURS,
      2,
      72,
    ),
  };
}

export function organizerEmail(): string {
  return (
    process.env.MEETUP_ORGANIZER_EMAIL?.trim() ||
    process.env.CONTACT_TO_EMAIL?.trim() ||
    process.env.ADMIN_EMAIL?.trim() ||
    ""
  );
}
