// Booking rules B1–B7 (docs/SPEC.md §4). Pure: no database, no clock – `now` is passed in.
import {
  MIN_DURATION_MINUTES,
  MIN_LEAD_MINUTES,
  OVERNIGHT_MAX_DURATION_MINUTES,
  STANDARD_MAX_DURATION_MINUTES,
  WINDOW_END_MINUTES,
  WINDOW_START_MINUTES,
} from "../config/booking.js";
import { addDaysToDateString, timeToMinutes, zonedToUtc } from "../lib/time.js";

export interface BookingTimesInput {
  /** "YYYY-MM-DD" in the booking time zone. Already format-validated by Zod. */
  serviceDate: string;
  /** "HH:mm" 24-hour. */
  startTime: string;
  /** "HH:mm" 24-hour. */
  endTime: string;
  overnight: boolean;
  /** Only staff can set this to true (checked in the service layer). */
  extensionApproved: boolean;
}

export type BookingField = "startTime" | "endTime" | "overnight";

export interface BookingError {
  field: BookingField;
  code:
    | "IN_PAST"
    | "END_BEFORE_START"
    | "TOO_SHORT"
    | "OUTSIDE_WINDOW"
    | "OVERNIGHT_NOT_NEEDED"
    | "TOO_LONG"
    | "OVERNIGHT_TOO_LONG";
  message: string;
}

export interface BookingResult {
  ok: boolean;
  startAt: Date;
  endAt: Date;
  durationMinutes: number;
  errors: BookingError[];
}

const MESSAGES = {
  IN_PAST: "Please choose a start time at least 1 hour from now.",
  END_BEFORE_START:
    "End time must be after start time. For a visit past midnight, turn on the overnight switch.",
  TOO_SHORT: "Visits must be at least 30 minutes.",
  OUTSIDE_WINDOW:
    "Standard visits run between 06:00 and 22:00. Turn on the overnight switch for other times.",
  OVERNIGHT_NOT_NEEDED:
    "This visit is within 06:00–22:00, so it doesn't need the overnight switch.",
  TOO_LONG: "Visits can be up to 4 hours. A coordinator can approve a longer visit.",
  OVERNIGHT_TOO_LONG: "Overnight visits must be shorter than 24 hours.",
} as const;

export function validateBooking(
  input: BookingTimesInput,
  now: Date,
  timezone: string,
): BookingResult {
  const startMin = timeToMinutes(input.startTime);
  const endMin = timeToMinutes(input.endTime);

  const startAt = zonedToUtc(input.serviceDate, input.startTime, timezone);
  const endsNextDay = input.overnight && endMin <= startMin;
  const endDate = endsNextDay ? addDaysToDateString(input.serviceDate, 1) : input.serviceDate;
  const endAt = zonedToUtc(endDate, input.endTime, timezone);
  const durationMinutes = Math.round((endAt.getTime() - startAt.getTime()) / 60000);

  const errors: BookingError[] = [];
  const add = (field: BookingField, code: BookingError["code"]) =>
    errors.push({ field, code, message: MESSAGES[code] });

  // B1 – start at least 1 hour from now
  if (startAt.getTime() - now.getTime() < MIN_LEAD_MINUTES * 60000) add("startTime", "IN_PAST");

  // B2 – without the overnight switch the end must be after the start
  const endNotAfterStart = !input.overnight && endMin <= startMin;
  if (endNotAfterStart) add("endTime", "END_BEFORE_START");

  // B3 – at least 30 minutes (skipped when B2 already says the end is wrong)
  if (!endNotAfterStart && durationMinutes < MIN_DURATION_MINUTES) add("endTime", "TOO_SHORT");

  // B4 – standard window 06:00–22:00 (06:00 and 22:00 themselves are allowed)
  if (!input.overnight) {
    if (startMin < WINDOW_START_MINUTES) add("startTime", "OUTSIDE_WINDOW");
    if (endMin > WINDOW_END_MINUTES) add("endTime", "OUTSIDE_WINDOW");
  }

  // B5 – overnight switch on, but the whole visit is inside the window on one day
  if (
    input.overnight &&
    !endsNextDay &&
    startMin >= WINDOW_START_MINUTES &&
    endMin <= WINDOW_END_MINUTES
  ) {
    add("overnight", "OVERNIGHT_NOT_NEEDED");
  }

  // B6 – more than 4 hours needs staff approval (standard visits only)
  if (
    !input.overnight &&
    !endNotAfterStart &&
    durationMinutes > STANDARD_MAX_DURATION_MINUTES &&
    !input.extensionApproved
  ) {
    add("endTime", "TOO_LONG");
  }

  // B7 – overnight visits are limited to 24 hours
  if (input.overnight && durationMinutes > OVERNIGHT_MAX_DURATION_MINUTES) {
    add("endTime", "OVERNIGHT_TOO_LONG");
  }

  return { ok: errors.length === 0, startAt, endAt, durationMinutes, errors };
}
