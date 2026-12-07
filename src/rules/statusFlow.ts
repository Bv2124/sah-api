// Status flow and who may do what (docs/SPEC.md §5, §6, §11). Pure: no database, `now` passed in.
import { EARLY_START_MINUTES } from "../config/booking.js";
import { SERVICE_STATUS_LABELS } from "../config/labels.js";
import { locationWindow } from "./locationWindow.js";
import {
  isStaff,
  type CancelReason,
  type PaymentMode,
  type PaymentStatus,
  type RequestType,
  type Role,
  type RuleResult,
  type ServiceStatus,
} from "./types.js";

export const ACTIONS = [
  "assign",
  "unassign",
  "add-co-tech",
  "change-times",
  "start",
  "pre-check",
  "post-check",
  "request-hold",
  "approve-hold",
  "decline-hold",
  "resume",
  "complete",
  "cancel",
  "request-cancel",
  "request-co-tech",
  "review",
  "pay",
  "chat",
  "track",
] as const;
export type Action = (typeof ACTIONS)[number];

const ACTION_VERBS: Record<Action, string> = {
  assign: "assign it",
  unassign: "remove the technician",
  "add-co-tech": "add a co-technician",
  "change-times": "change the times",
  start: "start it",
  "pre-check": "save the pre-work check",
  "post-check": "save the post-work check",
  "request-hold": "ask to pause it",
  "approve-hold": "approve the pause",
  "decline-hold": "decline the pause",
  resume: "resume it",
  complete: "complete it",
  cancel: "cancel it",
  "request-cancel": "ask to cancel it",
  "request-co-tech": "ask for a co-technician",
  review: "review it",
  pay: "pay for it",
  chat: "chat about it",
  track: "track the technician",
};

/** The facts about a service that the rules need (built by the service layer from the database). */
export interface ServiceFacts {
  status: ServiceStatus;
  startAt: Date;
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  clientId: string;
  primaryId: string | null;
  coTechIds: readonly string[];
  hasPre: boolean;
  hasPost: boolean;
  hasReview: boolean;
}

export interface Actor {
  id: string;
  role: Role;
}

export interface ActionContext {
  now: Date;
  /** Pending requests on the service (type only). */
  pendingRequests: readonly { type: RequestType }[];
  /** Given when actually cancelling, so the reason can be checked. Left out for allowedActions. */
  cancel?: { reason?: CancelReason | null; note?: string | null };
}

const ok: RuleResult = { ok: true };
const fail = (code: string, message: string): RuleResult => ({ ok: false, code, message });

const ACTIVE: readonly ServiceStatus[] = ["ASSIGNED", "IN_PROGRESS", "ON_HOLD"];
const OPEN: readonly ServiceStatus[] = ["UNASSIGNED", "ASSIGNED", "IN_PROGRESS", "ON_HOLD"];

function wrongStatus(service: ServiceFacts, action: Action): RuleResult {
  return fail(
    "INVALID_STATUS",
    `This service is ${SERVICE_STATUS_LABELS[service.status].toLowerCase()}, so you can't ${ACTION_VERBS[action]} now.`,
  );
}

const forbidden = (message = "You don't have permission to do that."): RuleResult =>
  fail("FORBIDDEN", message);

const hasPending = (ctx: ActionContext, type: RequestType) =>
  ctx.pendingRequests.some((r) => r.type === type);

export function checkAction(
  action: Action,
  args: { service: ServiceFacts; actor: Actor; context: ActionContext },
): RuleResult {
  const { service, actor, context } = args;
  const staff = isStaff(actor.role);
  const isClient = actor.role === "CLIENT" && actor.id === service.clientId;
  const isPrimary = service.primaryId !== null && actor.id === service.primaryId;
  const isCoTech = service.coTechIds.includes(actor.id);

  switch (action) {
    case "assign":
      if (!staff) return forbidden();
      return service.status === "UNASSIGNED" || service.status === "ASSIGNED"
        ? ok
        : wrongStatus(service, action);

    case "unassign":
      if (!staff) return forbidden();
      return service.status === "ASSIGNED" ? ok : wrongStatus(service, action);

    case "add-co-tech":
    case "change-times":
      if (!staff) return forbidden();
      return OPEN.includes(service.status) ? ok : wrongStatus(service, action);

    case "start": {
      if (!isPrimary) return forbidden("Only the technician leading this service can do that.");
      if (service.status !== "ASSIGNED") return wrongStatus(service, action);
      const opensAt = service.startAt.getTime() - EARLY_START_MINUTES * 60000;
      if (context.now.getTime() < opensAt) {
        return fail(
          "TOO_EARLY",
          "You can start a service from 2 hours before its start time.",
        );
      }
      if (service.paymentMode === "PAY_BEFORE" && service.paymentStatus !== "PAID") {
        return fail("PAYMENT_REQUIRED", "Payment needed before starting.");
      }
      return ok;
    }

    case "pre-check":
      if (!isPrimary) return forbidden("Only the technician leading this service can do that.");
      if (service.status !== "IN_PROGRESS") return wrongStatus(service, action);
      return service.hasPre
        ? fail("ALREADY_SAVED", "The pre-work check is already saved.")
        : ok;

    case "post-check":
      if (!isPrimary) return forbidden("Only the technician leading this service can do that.");
      if (service.status !== "IN_PROGRESS") return wrongStatus(service, action);
      if (!service.hasPre) {
        return fail("PRE_CHECK_MISSING", "Please save the pre-work check first.");
      }
      return service.hasPost
        ? fail("ALREADY_SAVED", "The post-work check is already saved.")
        : ok;

    case "request-hold":
      if (!isPrimary) return forbidden("Only the technician leading this service can do that.");
      if (service.status !== "IN_PROGRESS") return wrongStatus(service, action);
      return hasPending(context, "HOLD")
        ? fail("REQUEST_PENDING", "You've already asked to pause this service.")
        : ok;

    case "approve-hold":
    case "decline-hold":
      if (!isClient) return forbidden("Only the client of this service can do that.");
      if (service.status !== "IN_PROGRESS") return wrongStatus(service, action);
      return hasPending(context, "HOLD")
        ? ok
        : fail("NOT_FOUND", "There is no pause request waiting for an answer.");

    case "resume":
      if (!isPrimary) return forbidden("Only the technician leading this service can do that.");
      return service.status === "ON_HOLD" ? ok : wrongStatus(service, action);

    case "complete":
      if (!isPrimary) return forbidden("Only the technician leading this service can do that.");
      if (service.status !== "IN_PROGRESS") return wrongStatus(service, action);
      return service.hasPre && service.hasPost
        ? ok
        : fail(
            "CHECKLISTS_MISSING",
            "Please save both the pre-work and post-work checks before completing.",
          );

    case "cancel": {
      if (!staff && !isClient) return forbidden();
      const allowed = staff
        ? OPEN.includes(service.status)
        : service.status === "UNASSIGNED" || service.status === "ASSIGNED";
      if (!allowed) return wrongStatus(service, action);
      if (context.cancel) {
        if (!context.cancel.reason) {
          return fail("VALIDATION_ERROR", "Please choose a reason for cancelling.");
        }
        if (context.cancel.reason === "OTHER" && !context.cancel.note?.trim()) {
          return fail("VALIDATION_ERROR", "Please add a short note when the reason is Other.");
        }
      }
      return ok;
    }

    case "request-cancel":
      if (!isPrimary) return forbidden("Only the technician leading this service can do that.");
      if (!ACTIVE.includes(service.status)) return wrongStatus(service, action);
      return hasPending(context, "CANCEL")
        ? fail("REQUEST_PENDING", "You've already asked to cancel this service.")
        : ok;

    case "request-co-tech":
      if (!isPrimary) return forbidden("Only the technician leading this service can do that.");
      if (service.status !== "ASSIGNED" && service.status !== "IN_PROGRESS") {
        return wrongStatus(service, action);
      }
      return hasPending(context, "CO_TECH")
        ? fail("REQUEST_PENDING", "You've already asked for a co-technician.")
        : ok;

    case "review": {
      if (!isClient) return forbidden("Only the client of this service can do that.");
      const reviewable =
        service.status === "COMPLETED" || (service.status === "IN_PROGRESS" && service.hasPost);
      if (!reviewable) {
        return fail(
          "REVIEW_NOT_ALLOWED",
          "You can review the service once the technician has finished the work.",
        );
      }
      return service.hasReview
        ? fail("ALREADY_REVIEWED", "You've already reviewed this service.")
        : ok;
    }

    case "pay": {
      if (!isClient) return forbidden("Only the client of this service can do that.");
      const notAllowed = fail("PAYMENT_NOT_ALLOWED", "This service can't be paid for right now.");
      if (service.paymentStatus !== "PENDING") return notAllowed;
      if (service.paymentMode === "PAY_BEFORE") {
        return service.status === "UNASSIGNED" || service.status === "ASSIGNED" ? ok : notAllowed;
      }
      return service.status === "COMPLETED" ? ok : notAllowed;
    }

    case "chat":
      if (!isClient && !isPrimary && !isCoTech) return forbidden();
      return ACTIVE.includes(service.status)
        ? ok
        : fail("CHAT_CLOSED", "Chat is read-only because this service is no longer active.");

    case "track": {
      if (!staff && !isClient) return forbidden();
      if (!ACTIVE.includes(service.status)) return wrongStatus(service, action);
      return locationWindow(service, context.now).open
        ? ok
        : fail("LOCATION_WINDOW_CLOSED", "Live location isn't available yet.");
    }
  }
}

/**
 * The actions this person can do right now, for `allowedActions` in the API.
 * `include` limits the list to actions that already have an endpoint in the current phase.
 */
export function allowedActionsFor(
  service: ServiceFacts,
  actor: Actor,
  context: Omit<ActionContext, "cancel">,
  include: readonly Action[] = ACTIONS,
): Action[] {
  return include.filter((action) => checkAction(action, { service, actor, context }).ok);
}
