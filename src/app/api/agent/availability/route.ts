import { AGENT_LIMITS } from "@/lib/agent-config";
import { availabilityQuerySchema, zodErrorMessage } from "@/lib/agent-validate";
import { CalendarApiError } from "@/lib/google-calendar";
import { listMeetupAvailability } from "@/lib/meetup-booking";
import { clientIpFromRequest, takeRateLimit } from "@/lib/rate-limit";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const ip = clientIpFromRequest(request);
  const limited = takeRateLimit(
    `agent-availability:${ip}`,
    AGENT_LIMITS.availabilityMaxPerWindow,
    AGENT_LIMITS.availabilityWindowMs,
  );
  if (!limited.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many availability requests. Please wait and try again.",
        retryAfterSec: limited.retryAfterSec,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    );
  }

  const url = new URL(request.url);
  const parsed = availabilityQuerySchema.safeParse({
    timezone: url.searchParams.get("timezone") ?? undefined,
  });
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: zodErrorMessage(parsed.error) },
      { status: 400 },
    );
  }

  try {
    const availability = await listMeetupAvailability(parsed.data.timezone);
    return NextResponse.json({ ok: true, ...availability });
  } catch (err) {
    if (err instanceof CalendarApiError) {
      console.error("[agent/availability]", err);
      return NextResponse.json(
        {
          ok: false,
          error: "Could not load calendar availability. Please try again later.",
        },
        { status: 502 },
      );
    }
    console.error("[agent/availability]", err);
    return NextResponse.json(
      { ok: false, error: "Server error" },
      { status: 500 },
    );
  }
}
