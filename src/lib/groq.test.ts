import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { POST as chatPost } from "@/app/api/agent/chat/route";
import { AGENT_LIMITS } from "@/lib/agent-config";
import {
  GroqApiError,
  groqChatCompletion,
  parseRetryAfterMs,
  safeGroqMessage,
} from "@/lib/groq";
import { resetRateLimitForTests } from "@/lib/rate-limit";
import { promptHistory } from "@/lib/studio-agent";

const KEY = "gsk_testsecret123";
const VISITOR_TEXT = "my private question about penguins";
const CALENDAR_KEYS = [
  "GOOGLE_CALENDAR_CLIENT_ID",
  "GOOGLE_CALENDAR_CLIENT_SECRET",
  "GOOGLE_CALENDAR_REFRESH_TOKEN",
] as const;

type SentBody = {
  model: string;
  temperature: number;
  tools?: unknown[];
  tool_choice?: string;
  messages: { role: string; content: string | null }[];
};

const originalFetch = globalThis.fetch;
const savedEnv = { ...process.env };
let sent: SentBody[] = [];
let logs: string[] = [];

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers,
  });
}

const answer = (content: string | null, extra: object = {}) =>
  json(200, { choices: [{ message: { content, ...extra }, finish_reason: "stop" }] });

const rateLimited = (retryAfter?: string) =>
  json(
    429,
    {
      error: {
        message:
          "Rate limit reached for model `openai/gpt-oss-120b` in organization `org_abc123` on tokens per minute (TPM): Limit 8000, Used 5000, Requested 4000.",
        type: "tokens",
        code: "rate_limit_exceeded",
      },
    },
    {
      ...(retryAfter ? { "retry-after": retryAfter } : {}),
      "x-ratelimit-limit-tokens": "8000",
      "x-ratelimit-remaining-tokens": "3000",
    },
  );

const toolFailure = () =>
  json(400, {
    error: {
      message: `Tool call validation failed: attempted to call tool '${VISITOR_TEXT}' which was not in request.tools`,
      type: "invalid_request_error",
      code: "tool_use_failed",
      failed_generation: VISITOR_TEXT,
    },
  });

/** Answers Groq calls in order; Calendar calls go to `calendar`. */
function stub(steps: (() => Response)[], calendar?: (url: string) => Response) {
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (!url.startsWith("https://api.groq.com/")) {
      assert.ok(calendar, `unexpected request to ${url}`);
      return calendar(url);
    }
    sent.push(JSON.parse(String(init?.body)) as SentBody);
    const step = steps.shift();
    assert.ok(step, "more Groq calls than expected");
    return step();
  }) as typeof fetch;
}

function call(sleeps: number[] = [], deadline?: number) {
  return groqChatCompletion({
    messages: [{ role: "user", content: VISITOR_TEXT }],
    deadline,
    sleep: async (ms) => {
      sleeps.push(ms);
    },
  });
}

function chat(message: string) {
  return chatPost(
    new Request("http://localhost/api/agent/chat", {
      method: "POST",
      body: JSON.stringify({ message, timezone: "UTC" }),
      headers: { "Content-Type": "application/json" },
    }),
  );
}

beforeEach(() => {
  sent = [];
  logs = [];
  process.env.GROQ_API_KEY = KEY;
  delete process.env.GROQ_MODEL;
  for (const key of [...CALENDAR_KEYS, "AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET"]) {
    delete process.env[key];
  }
  for (const method of ["error", "info"] as const) {
    mock.method(console, method, (...args: unknown[]) => {
      logs.push(args.map(String).join(" "));
    });
  }
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  process.env = { ...savedEnv };
  mock.restoreAll();
  resetRateLimitForTests();
});

describe("Groq retries", () => {
  it("waits for retry-after, then succeeds", async () => {
    const sleeps: number[] = [];
    stub([() => rateLimited("2.5"), () => answer("Hello")]);
    assert.equal((await call(sleeps)).content, "Hello");
    assert.deepEqual(sleeps, [2500]);
  });

  it("fails straight away when retry-after is too long", async () => {
    const sleeps: number[] = [];
    stub([() => rateLimited("600")]);
    await assert.rejects(call(sleeps), (err: GroqApiError) => {
      assert.equal(err.kind, "rate_limited");
      assert.equal(err.retryAfterMs, 600_000);
      return true;
    });
    assert.deepEqual(sleeps, []);
  });

  it("retries server, network and empty failures with growing waits", async () => {
    const sleeps: number[] = [];
    stub([
      () => json(503, "<html>upstream</html>"),
      () => {
        throw new TypeError("fetch failed");
      },
      () => answer("Back"),
    ]);
    assert.equal((await call(sleeps)).content, "Back");
    assert.equal(sleeps.length, 2);
    assert.ok(sleeps[1]! > sleeps[0]!);

    stub([() => answer(""), () => answer("Now with text")]);
    assert.equal((await call()).content, "Now with text");
  });

  it("stops after the attempt limit", async () => {
    stub(Array.from({ length: AGENT_LIMITS.groqMaxAttempts }, () => () => json(500, {})));
    await assert.rejects(call(), { kind: "upstream" });
    assert.equal(sent.length, AGENT_LIMITS.groqMaxAttempts);
  });

  it("does not retry past the deadline", async () => {
    stub([() => rateLimited("3")]);
    await assert.rejects(call([], Date.now() + 4000), { kind: "rate_limited" });
  });

  it("retries a rejected tool call at temperature 0", async () => {
    stub([toolFailure, () => answer("Fine")]);
    assert.equal((await call()).content, "Fine");
    assert.deepEqual(sent.map((body) => body.temperature), [0.2, 0]);
  });

  it("does not retry requests that would fail again", async () => {
    const cases: [number, object, string][] = [
      [413, { code: "rate_limit_exceeded" }, "too_large"],
      [401, { code: "invalid_api_key" }, "config"],
      [404, { code: "model_not_found" }, "config"],
      [400, { code: "model_decommissioned" }, "config"],
      [400, { message: "bad" }, "bad_request"],
    ];
    for (const [status, error, kind] of cases) {
      stub([() => json(status, { error })]);
      await assert.rejects(call(), { kind });
    }
    assert.equal(sent.length, cases.length);
  });

  it("parses retry-after seconds and dates", () => {
    assert.equal(parseRetryAfterMs("7.66"), 7660);
    assert.equal(parseRetryAfterMs("Thu, 01 Jan 1970 00:00:05 GMT", 0), 5000);
    assert.equal(parseRetryAfterMs(null), null);
    assert.equal(parseRetryAfterMs("soon"), null);
  });
});

describe("Groq logging", () => {
  it("records status, code, message and rate-limit headers", async () => {
    stub([() => rateLimited("1"), () => answer("Hello")]);
    await call();
    const failure = logs.find((line) => line.includes("groq failed"))!;
    assert.match(failure, /"status":429/);
    assert.match(failure, /"code":"rate_limit_exceeded"/);
    assert.match(failure, /Limit 8000, Used 5000/);
    assert.match(failure, /"x-ratelimit-remaining-tokens":"3000"/);
    assert.match(failure, /"retry-after":"1"/);
    assert.doesNotMatch(failure, /org_abc123/);
  });

  it("never logs the key or visitor text", async () => {
    stub([
      toolFailure,
      () => json(401, { error: { message: `Invalid API Key ${KEY}` } }),
    ]);
    await assert.rejects(call());
    stub([() => answer(`You asked: ${VISITOR_TEXT}`)]);
    await call();
    assert.equal(logs.length, 3);
    assert.ok(!logs.join("\n").includes(VISITOR_TEXT));
    assert.ok(!logs.join("\n").includes("testsecret"));
  });

  it("drops quoted model output from 400 messages", () => {
    assert.equal(
      safeGroqMessage(`parameters {"a":"${VISITOR_TEXT}"} did not match`, 400),
      "parameters […] did not match",
    );
  });
});

describe("chat route with Groq", () => {
  it("answers a booking question with one call when Calendar is not connected", async () => {
    stub([() => answer("Please use the [contact form](/contact).")]);
    const res = await chat("Can I book a call this week?");
    assert.equal(res.status, 200);
    assert.equal(sent.length, 1);
    assert.equal(sent[0]!.tools, undefined);
    assert.equal(sent[0]!.tool_choice, undefined);
    assert.doesNotMatch(sent[0]!.messages[0]!.content!, /list_available_slots/);
  });

  it("returns a 503 with JSON and Retry-After when Groq stays busy", async () => {
    stub([() => rateLimited("45")]);
    const res = await chat("What do you build?");
    assert.equal(res.status, 503);
    assert.equal(res.headers.get("retry-after"), "45");
    const data = (await res.json()) as { ok: boolean; error: string };
    assert.equal(data.ok, false);
    assert.match(data.error, /about 45 seconds/);
  });

  it("never answers with a status Cloudflare replaces", async () => {
    for (const status of [400, 401, 413]) {
      stub([() => json(status, { error: { message: "x" } })]);
      const res = await chat("Hello?");
      assert.equal(res.status, 503);
      assert.ok(((await res.json()) as { error: string }).error);
    }
  });

  it("removes offer ids from the reply", async () => {
    stub([() => answer("Shopify apps (id: shopify-app)")]);
    const data = (await (await chat("Offers?")).json()) as { reply: string };
    assert.equal(data.reply, "Shopify apps");
  });

  it("still shows open times when the follow-up call fails", async () => {
    for (const key of CALENDAR_KEYS) process.env[key] = "test";
    const toolCall = {
      id: "call_1",
      type: "function",
      function: { name: "list_available_slots", arguments: "null" },
    };
    stub(
      [() => answer(null, { tool_calls: [toolCall] }), () => rateLimited("600")],
      (url) =>
        url.includes("/token")
          ? json(200, { access_token: "t", expires_in: 3600 })
          : json(200, { calendars: { primary: { busy: [] } } }),
    );
    const res = await chat("When are you free?");
    assert.equal(res.status, 200);
    const data = (await res.json()) as { reply: string; slots: unknown[] };
    assert.ok(data.slots.length > 0);
    assert.match(data.reply, /open times/);
    assert.equal(sent[0]!.tools?.length, 1);
    assert.equal(sent[1]!.tool_choice, "none");
  });

  it("keeps the whole prompt well under the old size", async () => {
    stub([() => answer("ok")]);
    await chat("What services do you offer, and which projects have you shipped?");
    const chars = sent[0]!.messages.reduce(
      (sum, message) => sum + (message.content?.length ?? 0),
      0,
    );
    assert.ok(chars < 9500, String(chars));
  });
});

describe("promptHistory", () => {
  it("keeps the newest turns within budget, in order", () => {
    const history = Array.from({ length: 16 }, (_, index) => ({
      role: index % 2 ? ("assistant" as const) : ("user" as const),
      content: `${index} ${"x".repeat(1900)}`,
    }));
    const kept = promptHistory(history);
    const chars = kept.reduce((sum, turn) => sum + turn.content!.length, 0);
    assert.ok(chars <= AGENT_LIMITS.promptHistoryChars);
    assert.ok(kept.at(-1)!.content!.startsWith("15 "));
    assert.ok(kept.length >= 2);
  });
});
