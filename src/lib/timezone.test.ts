import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatSlotLabel,
  isValidTimeZone,
  zonedWallTimeToUtc,
} from "@/lib/timezone";

describe("timezone helpers", () => {
  it("accepts IANA zones and rejects junk", () => {
    assert.equal(isValidTimeZone("Asia/Karachi"), true);
    assert.equal(isValidTimeZone("America/New_York"), true);
    assert.equal(isValidTimeZone("Not/AZone"), false);
    assert.equal(isValidTimeZone(""), false);
  });

  it("converts Karachi 10:00 to 05:00 UTC", () => {
    const utc = zonedWallTimeToUtc(2026, 12, 24, 10, 0, "Asia/Karachi");
    assert.equal(utc.toISOString(), "2026-12-24T05:00:00.000Z");
  });

  it("converts New York winter 10:00 to 15:00 UTC", () => {
    const utc = zonedWallTimeToUtc(2026, 1, 15, 10, 0, "America/New_York");
    assert.equal(utc.toISOString(), "2026-01-15T15:00:00.000Z");
  });

  it("formats a slot in the visitor zone", () => {
    const label = formatSlotLabel("2026-12-24T05:00:00.000Z", "Asia/Karachi");
    assert.match(label, /24/);
    assert.match(label, /10:00/i);
  });
});
