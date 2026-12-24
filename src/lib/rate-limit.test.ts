import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  clientIpFromRequest,
  resetRateLimitForTests,
  takeRateLimit,
} from "@/lib/rate-limit";

describe("rate limit", () => {
  it("allows up to the limit then blocks", () => {
    resetRateLimitForTests();
    const now = 1_000_000;
    assert.equal(takeRateLimit("ip:1", 2, 1000, now).ok, true);
    assert.equal(takeRateLimit("ip:1", 2, 1000, now + 10).ok, true);
    const blocked = takeRateLimit("ip:1", 2, 1000, now + 20);
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.ok(blocked.retryAfterSec >= 1);
    assert.equal(takeRateLimit("ip:1", 2, 1000, now + 1001).ok, true);
  });

  it("reads the first forwarded IP", () => {
    const request = new Request("http://localhost/api/agent/chat", {
      headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" },
    });
    assert.equal(clientIpFromRequest(request), "203.0.113.9");
  });
});
