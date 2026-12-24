import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  findMatchingSlot,
  generateWorkingSlots,
  slotIsBusy,
} from "@/lib/calendar-availability";
import type { MeetupHoursConfig } from "@/lib/agent-config";

const config: MeetupHoursConfig = {
  timeZone: "Asia/Karachi",
  workStart: "10:00",
  workEnd: "12:00",
  workDays: [1, 2, 3, 4, 5],
  slotMinutes: 30,
  horizonDays: 3,
  minNoticeHours: 2,
};

describe("meetup availability", () => {
  it("offers weekday morning slots in Karachi and labels them for the visitor", () => {
    // Thursday 24 Dec 2026 06:00 UTC = 11:00 PKT
    const now = new Date("2026-12-24T06:00:00.000Z");
    const slots = generateWorkingSlots({
      now,
      visitorTimeZone: "America/New_York",
      config,
    });
    assert.ok(slots.length > 0);
    assert.equal(slots[0]?.start, "2026-12-25T05:00:00.000Z");
    assert.match(slots[0]?.label ?? "", /Dec/i);
    assert.match(slots[0]?.hostLabel ?? "", /10:00/i);
  });

  it("skips weekends and busy intervals", () => {
    const now = new Date("2026-12-24T00:00:00.000Z");
    const fridayBusy = {
      start: "2026-12-25T05:00:00.000Z",
      end: "2026-12-25T05:30:00.000Z",
    };
    const slots = generateWorkingSlots({
      now,
      visitorTimeZone: "UTC",
      config: { ...config, horizonDays: 4 },
      busy: [fridayBusy],
    });
    assert.equal(
      slots.some((slot) => slot.start === fridayBusy.start),
      false,
    );
    // Saturday 26 Dec 2026 is a weekend in this config
    assert.equal(
      slots.some((slot) => slot.start.startsWith("2026-12-26")),
      false,
    );
  });

  it("detects overlap and exact slot matches", () => {
    assert.equal(
      slotIsBusy(
        new Date("2026-12-25T05:00:00.000Z"),
        new Date("2026-12-25T05:30:00.000Z"),
        [{ start: "2026-12-25T05:15:00.000Z", end: "2026-12-25T05:45:00.000Z" }],
      ),
      true,
    );
    const slots = generateWorkingSlots({
      now: new Date("2026-12-24T00:00:00.000Z"),
      visitorTimeZone: "UTC",
      config,
    });
    const first = slots[0];
    assert.ok(first);
    assert.equal(findMatchingSlot(first.start, slots)?.start, first.start);
    assert.equal(findMatchingSlot("2026-01-01T00:00:00.000Z", slots), undefined);
  });
});
