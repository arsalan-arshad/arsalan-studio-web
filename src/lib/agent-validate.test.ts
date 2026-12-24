import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bookRequestSchema,
  chatRequestSchema,
  resolveVisitorTimeZone,
} from "@/lib/agent-validate";
import { AGENT_LIMITS } from "@/lib/agent-config";

describe("agent request validation", () => {
  it("accepts a normal chat payload", () => {
    const parsed = chatRequestSchema.parse({
      message: "What Shopify work do you ship?",
      history: [{ role: "assistant", content: "Hello" }],
      timezone: "Europe/London",
    });
    assert.equal(parsed.message.startsWith("What Shopify"), true);
  });

  it("rejects empty and oversized chat messages", () => {
    assert.equal(chatRequestSchema.safeParse({ message: "   " }).success, false);
    assert.equal(
      chatRequestSchema.safeParse({
        message: "x".repeat(AGENT_LIMITS.maxMessageChars + 1),
      }).success,
      false,
    );
  });

  it("rejects oversized history", () => {
    const history = Array.from({ length: AGENT_LIMITS.maxHistoryMessages + 1 }, () => ({
      role: "user" as const,
      content: "hi",
    }));
    assert.equal(
      chatRequestSchema.safeParse({ message: "hello", history }).success,
      false,
    );
  });

  it("validates booking fields and falls back unknown timezones to UTC", () => {
    const ok = bookRequestSchema.parse({
      name: "Ada",
      email: "ada@example.com",
      topic: "Shopify inventory app",
      start: "2026-12-25T05:00:00.000Z",
      timezone: "Pacific/Auckland",
    });
    assert.equal(ok.email, "ada@example.com");
    assert.equal(
      bookRequestSchema.safeParse({
        name: "Ada",
        email: "not-an-email",
        topic: "Hi",
        start: "2026-12-25T05:00:00.000Z",
        timezone: "UTC",
      }).success,
      false,
    );
    assert.equal(resolveVisitorTimeZone("Nope/Zone"), "UTC");
    assert.equal(resolveVisitorTimeZone("Asia/Karachi"), "Asia/Karachi");
  });
});
