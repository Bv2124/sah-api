// Booking limits (docs/SPEC.md §4). Times are minutes after midnight in APP_TIMEZONE.
export const WINDOW_START = "06:00";
export const WINDOW_END = "22:00";
export const WINDOW_START_MINUTES = 6 * 60;
export const WINDOW_END_MINUTES = 22 * 60;
export const MIN_LEAD_MINUTES = 60;
export const MIN_DURATION_MINUTES = 30;
export const STANDARD_MAX_DURATION_MINUTES = 4 * 60;
export const OVERNIGHT_MAX_DURATION_MINUTES = 24 * 60;
// A technician may start, and live location opens, this long before startAt (§5, §8).
export const EARLY_START_MINUTES = 2 * 60;
