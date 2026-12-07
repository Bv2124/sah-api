// Assignee rules (docs/SPEC.md §5). Pure.
import { serviceCode } from "../lib/code.js";
import { formatRange } from "../lib/time.js";
import type { Role, RuleResult, ServiceStatus } from "./types.js";

/** Statuses in which a service blocks its people's calendar. */
export const BUSY_STATUSES: readonly ServiceStatus[] = ["ASSIGNED", "IN_PROGRESS", "ON_HOLD"];

const NOT_ELIGIBLE = "ASSIGNEE_NOT_ELIGIBLE";

/** Primary: an active technician, or an active trainee only on a sample service. */
export function canBePrimary(
  user: { role: Role; isActive: boolean },
  service: { isSample: boolean },
): RuleResult {
  if (!user.isActive) {
    return { ok: false, code: NOT_ELIGIBLE, message: "This person's account is not active." };
  }
  if (user.role === "TECHNICIAN") return { ok: true };
  if (user.role === "TRAINEE") {
    return service.isSample
      ? { ok: true }
      : {
          ok: false,
          code: NOT_ELIGIBLE,
          message: "Trainees can only lead sample services.",
        };
  }
  return {
    ok: false,
    code: NOT_ELIGIBLE,
    message: "Only technicians can be assigned to lead a service.",
  };
}

/** Co-technician: an active technician or trainee, not the primary and not already on the service. */
export function canBeCoTech(
  user: { id: string; role: Role; isActive: boolean },
  service: { primaryId: string | null; assigneeIds: readonly string[] },
): RuleResult {
  if (!user.isActive) {
    return { ok: false, code: NOT_ELIGIBLE, message: "This person's account is not active." };
  }
  if (user.role !== "TECHNICIAN" && user.role !== "TRAINEE") {
    return {
      ok: false,
      code: NOT_ELIGIBLE,
      message: "Only technicians and trainees can be co-technicians.",
    };
  }
  if (user.id === service.primaryId) {
    return {
      ok: false,
      code: NOT_ELIGIBLE,
      message: "This person already leads the service.",
    };
  }
  if (service.assigneeIds.includes(user.id)) {
    return {
      ok: false,
      code: NOT_ELIGIBLE,
      message: "This person is already on the service.",
    };
  }
  return { ok: true };
}

export interface BusyService {
  id: string;
  number: number;
  status: ServiceStatus;
  startAt: Date;
  endAt: Date;
}

/**
 * Finds a service of the person that overlaps the window [startAt, endAt).
 * `existing` is every service where they are PRIMARY or CO_TECH.
 * `ignoreServiceId` is the service being assigned or changed.
 */
export function findOverlap(
  window: { startAt: Date; endAt: Date },
  existing: readonly BusyService[],
  ignoreServiceId?: string,
): BusyService | null {
  for (const other of existing) {
    if (other.id === ignoreServiceId) continue;
    if (!BUSY_STATUSES.includes(other.status)) continue;
    if (window.startAt < other.endAt && other.startAt < window.endAt) return other;
  }
  return null;
}

/** The TECHNICIAN_BUSY message naming the clashing service and time. */
export function busyMessage(clash: BusyService, timeZone: string): string {
  return `This person already has ${serviceCode(clash.number)} on ${formatRange(clash.startAt, clash.endAt, timeZone)}.`;
}
