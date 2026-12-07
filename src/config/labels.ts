// Human labels for enums (docs/SPEC.md §3). Served by GET /api/meta.
import type {
  CancelReason,
  PaymentMode,
  PaymentStatus,
  PayoutStatus,
  Priority,
  RequestType,
  Role,
  ServiceStatus,
  ServiceType,
} from "../rules/types.js";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrator",
  COORDINATOR: "Coordinator",
  TECHNICIAN: "Technician",
  TRAINEE: "Trainee",
  CLIENT: "Client",
};

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  HOUSEHOLD: "Household activities",
  MEAL_PREP: "Meal preparation",
  GARDENING: "Gardening help",
  ELDER_CARE: "Elder care",
  OTHER: "Other",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

export const PAYMENT_MODE_LABELS: Record<PaymentMode, string> = {
  PAY_BEFORE: "Pay before the service",
  PAY_AFTER: "Pay after the service",
};

export const SERVICE_STATUS_LABELS: Record<ServiceStatus, string> = {
  UNASSIGNED: "Unassigned",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In progress",
  ON_HOLD: "On hold",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const CANCEL_REASON_LABELS: Record<CancelReason, string> = {
  CHANGE_OF_PLANS: "Change of plans",
  NO_LONGER_NEEDED: "No longer needed",
  BOOKED_BY_MISTAKE: "Booked by mistake",
  SCHEDULE_CONFLICT: "Schedule conflict",
  TECHNICIAN_UNAVAILABLE: "Technician unavailable",
  HEALTH_OR_EMERGENCY: "Health or emergency",
  SAFETY_CONCERN: "Safety concern",
  OTHER: "Other (note required)",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: "Pending",
  PAID: "Paid",
  REFUND_PENDING: "Refund pending",
  REFUNDED: "Refunded",
};

export const PAYOUT_STATUS_LABELS: Record<PayoutStatus, string> = {
  PENDING: "Pending",
  PAID: "Paid",
};

export const REQUEST_TYPE_LABELS: Record<RequestType, string> = {
  HOLD: "Pause the service",
  CANCEL: "Cancel the service",
  CO_TECH: "Add a co-technician",
};
