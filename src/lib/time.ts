import { addMinutes } from "date-fns";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

/** "2026-12-08" + "10:00" in the given time zone → the UTC instant. */
export function zonedToUtc(date: string, time: string, timeZone: string): Date {
  return fromZonedTime(`${date}T${time}:00`, timeZone);
}

/** Adds whole calendar days to a "YYYY-MM-DD" string (no time zone involved). */
export function addDaysToDateString(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** "HH:mm" → minutes after midnight. */
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number) as [number, number];
  return h * 60 + m;
}

/** The calendar date ("YYYY-MM-DD") of an instant in a time zone. */
export function dateInZone(instant: Date, timeZone: string): string {
  return formatInTimeZone(instant, timeZone, "yyyy-MM-dd");
}

/** The time of day ("HH:mm") of an instant in a time zone. */
export function timeInZone(instant: Date, timeZone: string): string {
  return formatInTimeZone(instant, timeZone, "HH:mm");
}

/** e.g. "Tue 9 Dec, 14:00–16:00" (same-day) in the given time zone. */
export function formatRange(startAt: Date, endAt: Date, timeZone: string): string {
  const day = formatInTimeZone(startAt, timeZone, "EEE d MMM");
  const start = timeInZone(startAt, timeZone);
  const end = timeInZone(endAt, timeZone);
  const sameDay = dateInZone(startAt, timeZone) === dateInZone(endAt, timeZone);
  return sameDay
    ? `${day}, ${start}–${end}`
    : `${day}, ${start} – ${formatInTimeZone(endAt, timeZone, "EEE d MMM")}, ${end}`;
}

export { addMinutes };
