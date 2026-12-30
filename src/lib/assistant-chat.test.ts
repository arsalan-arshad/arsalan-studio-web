import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CHAT_UNAVAILABLE,
  chatHistory,
  readChatResponse,
  type ChatTurn,
} from "@/lib/assistant-chat";
import { chatRequestSchema } from "@/lib/agent-validate";

describe("readChatResponse", () => {
  it("reads replies and JSON errors", () => {
    assert.deepEqual(readChatResponse(200, '{"ok":true,"reply":"Hi","slots":[]}'), {
      ok: true,
      reply: "Hi",
      slots: [],
    });
    assert.deepEqual(readChatResponse(503, '{"ok":false,"error":"Busy"}'), {
      ok: false,
      message: "Busy",
    });
  });

  it("has a useful message when the body is not our JSON", () => {
    for (const body of ["error code: 502", "<html>bad</html>", "", "null", "[]"]) {
      assert.deepEqual(readChatResponse(502, body), {
        ok: false,
        message: CHAT_UNAVAILABLE,
      });
    }
    const limited = readChatResponse(429, "rate limited");
    assert.ok(!limited.ok && /wait a minute/.test(limited.message));
    assert.equal(readChatResponse(200, "<html>").ok, false);
  });
});

describe("chatHistory", () => {
  it("still validates after a long reply", () => {
    const turns: ChatTurn[] = [
      { role: "user", content: "List everything" },
      { role: "assistant", content: "x".repeat(3000) },
    ];
    const parsed = chatRequestSchema.safeParse({
      message: "And then?",
      history: chatHistory(turns),
    });
    assert.ok(parsed.success);
  });

  it("leaves out failed exchanges", () => {
    assert.deepEqual(
      chatHistory([
        { role: "user", content: "one" },
        { role: "assistant", content: "answer" },
        { role: "user", content: "two" },
        { role: "assistant", content: "Busy", failed: true },
      ]),
      [
        { role: "user", content: "one" },
        { role: "assistant", content: "answer" },
      ],
    );
  });
});
