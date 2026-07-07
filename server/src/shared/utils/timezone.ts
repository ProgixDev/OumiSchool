import { ValidationError } from "../errors/AppError";

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (
    !Number.isFinite(h) ||
    !Number.isFinite(m) ||
    h < 0 ||
    h > 23 ||
    m < 0 ||
    m > 59
  ) {
    throw new ValidationError(`Invalid HH:MM value: ${hhmm}`);
  }
  return h * 60 + m;
}

export function assertValidTimeZone(timeZone: string): void {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
  } catch {
    throw new ValidationError("Invalid timezone");
  }
}

export function getZonedDayAndMinutes(
  date: Date,
  timeZone: string,
): { dayOfWeek: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const weekdayLabel = parts.find((p) => p.type === "weekday")?.value;
  const hourValue = Number(parts.find((p) => p.type === "hour")?.value);
  const minuteValue = Number(parts.find((p) => p.type === "minute")?.value);

  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  if (!weekdayLabel || !(weekdayLabel in dayMap)) {
    throw new ValidationError("Failed to resolve weekday in timezone");
  }
  if (!Number.isFinite(hourValue) || !Number.isFinite(minuteValue)) {
    throw new ValidationError("Failed to resolve time in timezone");
  }

  return {
    dayOfWeek: dayMap[weekdayLabel],
    minutes: hourValue * 60 + minuteValue,
  };
}

export function assertWithinAvailabilityForTimezone(
  availability: Array<{
    dayOfWeek: number;
    startTime: string;
    endTime: string;
  }>,
  start: Date,
  end: Date,
  timeZone: string,
): void {
  assertValidTimeZone(timeZone);
  const startLocal = getZonedDayAndMinutes(start, timeZone);
  const endLocal = getZonedDayAndMinutes(end, timeZone);

  // Current availability model is single-day HH:MM ranges, so cross-day local windows are invalid.
  if (startLocal.dayOfWeek !== endLocal.dayOfWeek) {
    throw new ValidationError(
      "Requested time crosses local-day boundary in tutor timezone",
    );
  }

  const ok = availability.some((slot) => {
    if (slot.dayOfWeek !== startLocal.dayOfWeek) return false;
    return (
      startLocal.minutes >= parseMinutes(slot.startTime) &&
      endLocal.minutes <= parseMinutes(slot.endTime)
    );
  });

  if (!ok) {
    throw new ValidationError("Requested time is outside tutor availability");
  }
}
