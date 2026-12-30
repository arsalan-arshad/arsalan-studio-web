import { AGENT_LIMITS, isGroqConfigured } from "@/lib/agent-config";
import {
  chatRequestSchema,
  zodErrorMessage,
} from "@/lib/agent-validate";
import { GroqApiError, GroqNotConfiguredError } from "@/lib/groq";
import { clientIpFromRequest, takeRateLimit } from "@/lib/rate-limit";
import { runStudioAgent } from "@/lib/studio-agent";
import { NextResponse } from "next/server";

function chatFailure(err: GroqApiError): {
  error: string;
  retryAfterSec?: number;
} {
  if (err.kind === "rate_limited") {
    const retryAfterSec = Math.max(1, Math.ceil((err.retryAfterMs ?? 0) / 1000));
    if (err.retryAfterMs === null) {
      return { error: "The assistant is busy right now. Please try again in a minute." };
    }
    return {
      error:
        retryAfterSec <= 90
          ? `The assistant is busy right now. Please try again in about ${retryAfterSec} second${retryAfterSec === 1 ? "" : "s"}.`
          : "The assistant has reached its limit for now. Please try again later.",
      retryAfterSec,
    };
  }
  if (err.kind === "too_large") {
    return {
      error: "That was too long for the assistant. Please try a shorter question.",
    };
  }
  return {
    error: "The assistant is having trouble right now. Please try again in a moment.",
  };
}

export async function POST(request: Request) {
  const ip = clientIpFromRequest(request);
  const limited = takeRateLimit(
    `agent-chat:${ip}`,
    AGENT_LIMITS.chatMaxPerWindow,
    AGENT_LIMITS.chatWindowMs,
  );
  if (!limited.ok) {
    return NextResponse.json(
      {
        ok: false,
        error: "Too many assistant requests. Please wait and try again.",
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

  const parsed = chatRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: zodErrorMessage(parsed.error) },
      { status: 400 },
    );
  }

  if (!isGroqConfigured()) {
    const result = await runStudioAgent(parsed.data);
    return NextResponse.json(
      {
        ok: false,
        error: result.reply,
        groqConfigured: false,
        bookingConfigured: result.bookingConfigured,
      },
      { status: 503 },
    );
  }

  try {
    const result = await runStudioAgent(parsed.data);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof GroqNotConfiguredError) {
      return NextResponse.json(
        { ok: false, error: "Assistant is not configured", groqConfigured: false },
        { status: 503 },
      );
    }
    if (err instanceof GroqApiError) {
      const failure = chatFailure(err);
      return NextResponse.json(
        { ok: false, ...failure },
        {
          // Cloudflare replaces the body of a 502 or 504, but not of a 503.
          status: 503,
          headers: failure.retryAfterSec
            ? { "Retry-After": String(failure.retryAfterSec) }
            : undefined,
        },
      );
    }
    console.error("[agent/chat]", err);
    return NextResponse.json(
      { ok: false, error: "Server error" },
      { status: 500 },
    );
  }
}
