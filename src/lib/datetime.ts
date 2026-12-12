import { APP_TIMEZONE } from "@/config/brand";

/** Calendar date ("YYYY-MM-DD") and minutes since midnight in the academy timezone. */
export interface ZonedNow {
  date: string;
  minutes: number;
}

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function zonedNow(now: Date = new Date()): ZonedNow {
  const parts = Object.fromEntries(
    partsFormatter.formatToParts(now).map((part) => [part.type, part.value]),
  ) as Record<string, string>;
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

/** "08:00" or "08:00:00" -> 480. Returns null for empty or malformed input. */
export function timeToMinutes(time: string | null | undefined): number | null {
  if (!time) return null;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(time.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** Parse a "YYYY-MM-DD" string as a UTC date so formatting never shifts the day. */
function parseDateOnly(date: string): Date {
  return new Date(`${date}T00:00:00Z`);
}

const longDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const shortDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
});

/** "Saturday, 12 December 2026" */
export function formatLongDate(date: string): string {
  return longDate.format(parseDateOnly(date));
}

/** "Sat, 12 Dec" */
export function formatShortDate(date: string): string {
  return shortDate.format(parseDateOnly(date));
}

/** "08:00:00" -> "8:00 AM". */
export function formatTime(time: string | null | undefined): string | null {
  const total = timeToMinutes(time);
  if (total === null) return null;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${suffix}`;
}

/** "8:00 AM - 9:00 AM" when both a start time and duration are known. */
export function formatTimeRange(
  time: string | null | undefined,
  durationMinutes: number | null | undefined,
): string | null {
  const start = timeToMinutes(time);
  if (start === null) return null;
  const startLabel = formatTime(time);
  if (!durationMinutes) return startLabel;
  const end = (start + durationMinutes) % (24 * 60);
  const endLabel = formatTime(
    `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`,
  );
  return `${startLabel} - ${endLabel}`;
}

/** "1 hr 30 min", "45 min" */
export function formatDuration(minutes: number | null | undefined): string | null {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

const dayParts = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });

/** { weekday: "Sat", day: "12", month: "Dec" } for calendar-style date tiles. */
export function dateParts(date: string): { weekday: string; day: string; month: string } {
  const parts = Object.fromEntries(dayParts.formatToParts(parseDateOnly(date)).map((p) => [p.type, p.value]));
  return { weekday: parts.weekday ?? "", day: parts.day ?? "", month: parts.month ?? "" };
}

/** "Good morning" / "Good afternoon" / "Good evening" for minutes since midnight. */
export function greetingFor(minutes: number): string {
  if (minutes < 12 * 60) return "Good morning";
  if (minutes < 17 * 60) return "Good afternoon";
  return "Good evening";
}
