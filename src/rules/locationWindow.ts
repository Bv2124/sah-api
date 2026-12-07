// Live-location window (docs/SPEC.md §8). Pure.
import { EARLY_START_MINUTES } from "../config/booking.js";
import type { ServiceStatus } from "./types.js";

const ACTIVE: readonly ServiceStatus[] = ["ASSIGNED", "IN_PROGRESS", "ON_HOLD"];

export function locationWindow(
  service: { status: ServiceStatus; startAt: Date },
  now: Date,
): { open: boolean; availableFrom: Date } {
  const availableFrom = new Date(service.startAt.getTime() - EARLY_START_MINUTES * 60000);
  const open = ACTIVE.includes(service.status) && now.getTime() >= availableFrom.getTime();
  return { open, availableFrom };
}
