// Plain string types used by the pure rules, so rules never import Prisma.
// They match the enums in prisma/schema.prisma (docs/SPEC.md §3).
export type Role = "ADMIN" | "COORDINATOR" | "TECHNICIAN" | "TRAINEE" | "CLIENT";
export type ServiceType = "HOUSEHOLD" | "MEAL_PREP" | "GARDENING" | "ELDER_CARE" | "OTHER";
export type Priority = "LOW" | "MEDIUM" | "HIGH";
export type PaymentMode = "PAY_BEFORE" | "PAY_AFTER";
export type ServiceStatus =
  | "UNASSIGNED"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "ON_HOLD"
  | "COMPLETED"
  | "CANCELLED";
export type RequestType = "HOLD" | "CANCEL" | "CO_TECH";
export type PaymentStatus = "PENDING" | "PAID" | "REFUND_PENDING" | "REFUNDED";
export type PayoutStatus = "PENDING" | "PAID";
export type TrainingStatus = "SCHEDULED" | "COMPLETED";
export type CancelReason =
  | "CHANGE_OF_PLANS"
  | "NO_LONGER_NEEDED"
  | "BOOKED_BY_MISTAKE"
  | "SCHEDULE_CONFLICT"
  | "TECHNICIAN_UNAVAILABLE"
  | "HEALTH_OR_EMERGENCY"
  | "SAFETY_CONCERN"
  | "OTHER";

/** Result of a rule check that can fail with a code and a plain-text message. */
export type RuleResult = { ok: true } | { ok: false; code: string; message: string };

export const STAFF_ROLES: readonly Role[] = ["ADMIN", "COORDINATOR"];
export const isStaff = (role: Role): boolean => STAFF_ROLES.includes(role);
