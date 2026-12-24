import {
  meetupHoursConfig,
  type MeetupHoursConfig,
} from "@/lib/agent-config";
import {
  addCalendarDays,
  formatSlotLabel,
  parseHm,
  zonedParts,
  zonedWallTimeToUtc,
} from "@/lib/timezone";

export type BusyInterval = {
  start: string;
  end: string;
};

export type MeetupSlot = {
  start: string;
  end: string;
  label: string;
  hostLabel: string;
};

export function rangesOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function slotIsBusy(
  start: Date,
  end: Date,
  busy: BusyInterval[],
): boolean {
  return busy.some((interval) =>
    rangesOverlap(start, end, new Date(interval.start), new Date(interval.end)),
  );
}

export function generateWorkingSlots(opts: {
  now?: Date;
  visitorTimeZone: string;
  config?: MeetupHoursConfig;
  busy?: BusyInterval[];
}): MeetupSlot[] {
  const config = opts.config ?? meetupHoursConfig();
  const now = opts.now ?? new Date();
  const busy = opts.busy ?? [];
  const startHm = parseHm(config.workStart);
  const endHm = parseHm(config.workEnd);
  const workStartMinutes = startHm.hour * 60 + startHm.minute;
  const workEndMinutes = endHm.hour * 60 + endHm.minute;
  if (workEndMinutes <= workStartMinutes) return [];

  const noticeMs = config.minNoticeHours * 60 * 60 * 1000;
  const earliest = new Date(now.getTime() + noticeMs);
  const hostToday = zonedParts(now, config.timeZone);
  const slots: MeetupSlot[] = [];

  for (let dayOffset = 0; dayOffset < config.horizonDays; dayOffset += 1) {
    const ymd = addCalendarDays(
      hostToday.year,
      hostToday.month,
      hostToday.day,
      dayOffset,
    );
    const noon = zonedWallTimeToUtc(
      ymd.year,
      ymd.month,
      ymd.day,
      12,
      0,
      config.timeZone,
    );
    const weekday = zonedParts(noon, config.timeZone).weekday;
    if (!config.workDays.includes(weekday)) continue;

    for (
      let minutes = workStartMinutes;
      minutes + config.slotMinutes <= workEndMinutes;
      minutes += config.slotMinutes
    ) {
      const hour = Math.floor(minutes / 60);
      const minute = minutes % 60;
      const start = zonedWallTimeToUtc(
        ymd.year,
        ymd.month,
        ymd.day,
        hour,
        minute,
        config.timeZone,
      );
      const end = new Date(start.getTime() + config.slotMinutes * 60 * 1000);
      if (start < earliest) continue;
      if (slotIsBusy(start, end, busy)) continue;
      slots.push({
        start: start.toISOString(),
        end: end.toISOString(),
        label: formatSlotLabel(start.toISOString(), opts.visitorTimeZone),
        hostLabel: formatSlotLabel(start.toISOString(), config.timeZone),
      });
    }
  }

  return slots;
}

export function findMatchingSlot(
  startIso: string,
  slots: MeetupSlot[],
): MeetupSlot | undefined {
  const startMs = new Date(startIso).getTime();
  if (!Number.isFinite(startMs)) return undefined;
  return slots.find((slot) => new Date(slot.start).getTime() === startMs);
}
