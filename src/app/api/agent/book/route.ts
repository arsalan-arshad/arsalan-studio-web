import { AGENT_LIMITS } from "@/lib/agent-config";
import { bookRequestSchema, zodErrorMessage } from "@/lib/agent-validate";
import { bookMeetup } from "@/lib/meetup-booking";
import { clientIpFromRequest, takeRateLimit } from "@/lib/rate-limit";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const ip = clientIpFromRequest(request);
  const limited = takeRateLimit(
    `agent-book:${ip}`,
    AGENT_LIMITS.bookMaxPerWindow,
    AGENT_LIMITS.bookWindowMs,
  );
  if (!limited.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many booking attempts. Please wait and try again.",
        retryAfterSec: limited.retryAfterSec,
      },
      {
        status: 429,
        headers: { "Retry-After": String(limited.retryAfterSec) },
      },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON" },
      { status: 400 },
    );
  }

  const parsed = bookRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: zodErrorMessage(parsed.error) },
      { status: 400 },
    );
  }

  try {
    const result = await bookMeetup(parsed.data);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, error: result.error },
        { status: result.status },
      );
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("[agent/book]", err);
    return NextResponse.json(
      { ok: false, error: "Server error" },
      { status: 500 },
    );
  }
}
