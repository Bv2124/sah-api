import { addMinutes } from "date-fns";
import { WINDOW_END_MINUTES, WINDOW_START_MINUTES } from "../config/booking.js";
import { addDaysToDateString, dateInZone, timeInZone, timeToMinutes } from "./time.js";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The first 1-hour slot that starts at least `leadMinutes` from `now`, on a half hour,
 * and fits inside 06:00–22:00 (so the latest start is 21:00). May be tomorrow.
 */
export function firstSlotStart(
  now: Date,
  timeZone: string,
  leadMinutes = 90,
): { date: string; time: string } {
  const earliest = addMinutes(now, leadMinutes);
  const date = dateInZone(earliest, timeZone);
  const wholeMinutes = timeToMinutes(timeInZone(earliest, timeZone));
  const hasSeconds = earliest.getUTCSeconds() > 0 || earliest.getUTCMilliseconds() > 0;
  const rounded = Math.ceil((wholeMinutes + (hasSeconds ? 0.001 : 0)) / 30) * 30;

  const latestStart = WINDOW_END_MINUTES - 60;
  if (rounded < WINDOW_START_MINUTES) return { date, time: "06:00" };
  if (rounded > latestStart) return { date: addDaysToDateString(date, 1), time: "06:00" };
  return { date, time: `${pad(Math.floor(rounded / 60))}:${pad(rounded % 60)}` };
}
