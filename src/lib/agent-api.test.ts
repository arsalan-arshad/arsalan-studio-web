import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { POST as bookPost } from "@/app/api/agent/book/route";
import { POST as chatPost } from "@/app/api/agent/chat/route";
import { GET as availabilityGet } from "@/app/api/agent/availability/route";
import { resetRateLimitForTests } from "@/lib/rate-limit";

afterEach(() => {
  resetRateLimitForTests();
});

describe("agent API validation", () => {
  it("rejects invalid chat JSON and empty messages", async () => {
    const badJson = await chatPost(
      new Request("http://localhost/api/agent/chat", {
        method: "POST",
        body: "not-json",
        headers: { "Content-Type": "application/json" },
      }),
    );
    assert.equal(badJson.status, 400);

    const empty = await chatPost(
      new Request("http://localhost/api/agent/chat", {
        method: "POST",
        body: JSON.stringify({ message: "" }),
        headers: { "Content-Type": "application/json" },
      }),
    );
    assert.equal(empty.status, 400);
  });

  it("returns 503 for chat when Groq is unset", async () => {
    const previous = process.env.GROQ_API_KEY;
    delete process.env.GROQ_API_KEY;
    try {
      const res = await chatPost(
        new Request("http://localhost/api/agent/chat", {
          method: "POST",
          body: JSON.stringify({ message: "What do you build?" }),
          headers: { "Content-Type": "application/json" },
        }),
      );
      assert.equal(res.status, 503);
      const data = (await res.json()) as { groqConfigured?: boolean };
      assert.equal(data.groqConfigured, false);
    } finally {
      if (previous === undefined) delete process.env.GROQ_API_KEY;
      else process.env.GROQ_API_KEY = previous;
    }
  });

  it("rejects invalid booking payloads", async () => {
    const res = await bookPost(
      new Request("http://localhost/api/agent/book", {
        method: "POST",
        body: JSON.stringify({
          name: "Ada",
          email: "nope",
          topic: "Hello",
          start: "2026-12-25T05:00:00.000Z",
          timezone: "UTC",
        }),
        headers: { "Content-Type": "application/json" },
      }),
    );
    assert.equal(res.status, 400);
  });

  it("returns 503 when booking without Calendar credentials", async () => {
    const keys = [
      "GOOGLE_CALENDAR_CLIENT_ID",
      "GOOGLE_CALENDAR_CLIENT_SECRET",
      "GOOGLE_CALENDAR_REFRESH_TOKEN",
      "AUTH_GOOGLE_ID",
      "AUTH_GOOGLE_SECRET",
    ] as const;
    const previous = Object.fromEntries(
      keys.map((key) => [key, process.env[key]]),
    );
    for (const key of keys) delete process.env[key];
    try {
      const res = await bookPost(
        new Request("http://localhost/api/agent/book", {
          method: "POST",
          body: JSON.stringify({
            name: "Ada",
            email: "ada@example.com",
            topic: "Shopify inventory app",
            start: "2026-12-25T05:00:00.000Z",
            timezone: "UTC",
          }),
          headers: { "Content-Type": "application/json" },
        }),
      );
      assert.equal(res.status, 503);
    } finally {
      for (const key of keys) {
        const value = previous[key];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });

  it("returns unconfigured availability without inventing slots", async () => {
    const keys = [
      "GOOGLE_CALENDAR_CLIENT_ID",
      "GOOGLE_CALENDAR_CLIENT_SECRET",
      "GOOGLE_CALENDAR_REFRESH_TOKEN",
      "AUTH_GOOGLE_ID",
      "AUTH_GOOGLE_SECRET",
    ] as const;
    const previous = Object.fromEntries(
      keys.map((key) => [key, process.env[key]]),
    );
    for (const key of keys) delete process.env[key];
    try {
      const res = await availabilityGet(
        new Request("http://localhost/api/agent/availability?timezone=UTC"),
      );
      assert.equal(res.status, 200);
      const data = (await res.json()) as {
        configured?: boolean;
        slots?: unknown[];
      };
      assert.equal(data.configured, false);
      assert.deepEqual(data.slots, []);
    } finally {
      for (const key of keys) {
        const value = previous[key];
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  });
});
