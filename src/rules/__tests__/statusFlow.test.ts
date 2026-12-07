import { describe, expect, it } from "vitest";
import {
  ACTIONS,
  allowedActionsFor,
  checkAction,
  type Action,
  type ActionContext,
  type Actor,
  type ServiceFacts,
} from "../statusFlow.js";

const START = new Date("2026-12-08T10:00:00Z");
const NOW = new Date("2026-12-08T09:00:00Z"); // 1 hour before start (inside the 2-hour window)

const client: Actor = { id: "client1", role: "CLIENT" };
const otherClient: Actor = { id: "client2", role: "CLIENT" };
const primary: Actor = { id: "tech1", role: "TECHNICIAN" };
const coTech: Actor = { id: "tech2", role: "TECHNICIAN" };
const stranger: Actor = { id: "tech3", role: "TECHNICIAN" };
const coordinator: Actor = { id: "coord1", role: "COORDINATOR" };
const admin: Actor = { id: "admin1", role: "ADMIN" };

const service = (over: Partial<ServiceFacts> = {}): ServiceFacts => ({
  status: "ASSIGNED",
  startAt: START,
  paymentMode: "PAY_AFTER",
  paymentStatus: "PENDING",
  clientId: "client1",
  primaryId: "tech1",
  coTechIds: ["tech2"],
  hasPre: false,
  hasPost: false,
  hasReview: false,
  ...over,
});
const ctx = (over: Partial<ActionContext> = {}): ActionContext => ({
  now: NOW,
  pendingRequests: [],
  ...over,
});

function check(action: Action, s: ServiceFacts, actor: Actor, c: ActionContext = ctx()) {
  return checkAction(action, { service: s, actor, context: c });
}
const code = (r: ReturnType<typeof check>) => (r.ok ? "OK" : r.code);

describe("status flow – wrong status gives INVALID_STATUS with a plain message", () => {
  it("names the status and the action", () => {
    const r = check("start", service({ status: "COMPLETED" }), primary);
    expect(r).toEqual({
      ok: false,
      code: "INVALID_STATUS",
      message: "This service is completed, so you can't start it now.",
    });
  });
});

describe("assign / unassign / add-co-tech / change-times (staff)", () => {
  it("lets staff assign UNASSIGNED and ASSIGNED, and admin counts as staff", () => {
    expect(code(check("assign", service({ status: "UNASSIGNED" }), coordinator))).toBe("OK");
    expect(code(check("assign", service({ status: "ASSIGNED" }), admin))).toBe("OK");
  });
  it("refuses assign once started, and for non-staff", () => {
    expect(code(check("assign", service({ status: "IN_PROGRESS" }), coordinator))).toBe("INVALID_STATUS");
    expect(code(check("assign", service(), primary))).toBe("FORBIDDEN");
    expect(code(check("assign", service(), client))).toBe("FORBIDDEN");
  });
  it("unassign only in ASSIGNED", () => {
    expect(code(check("unassign", service(), coordinator))).toBe("OK");
    expect(code(check("unassign", service({ status: "UNASSIGNED" }), coordinator))).toBe("INVALID_STATUS");
  });
  it("add-co-tech and change-times work in every open status but not final ones", () => {
    for (const status of ["UNASSIGNED", "ASSIGNED", "IN_PROGRESS", "ON_HOLD"] as const) {
      expect(code(check("add-co-tech", service({ status }), coordinator))).toBe("OK");
      expect(code(check("change-times", service({ status }), coordinator))).toBe("OK");
    }
    for (const status of ["COMPLETED", "CANCELLED"] as const) {
      expect(code(check("add-co-tech", service({ status }), coordinator))).toBe("INVALID_STATUS");
      expect(code(check("change-times", service({ status }), coordinator))).toBe("INVALID_STATUS");
    }
  });
});

describe("start", () => {
  it("lets the primary start from 2 hours before the start time", () => {
    expect(code(check("start", service(), primary))).toBe("OK");
    expect(code(check("start", service(), primary, ctx({ now: new Date("2026-12-08T08:00:00Z") })))).toBe("OK");
  });
  it("refuses with TOO_EARLY just under 2 hours before", () => {
    const r = check("start", service(), primary, ctx({ now: new Date("2026-12-08T07:59:59Z") }));
    expect(code(r)).toBe("TOO_EARLY");
  });
  it("needs payment first for PAY_BEFORE services", () => {
    const unpaid = service({ paymentMode: "PAY_BEFORE", paymentStatus: "PENDING" });
    expect(check("start", unpaid, primary)).toMatchObject({ ok: false, code: "PAYMENT_REQUIRED" });
    expect(code(check("start", service({ paymentMode: "PAY_BEFORE", paymentStatus: "PAID" }), primary))).toBe("OK");
  });
  it("does not need payment for PAY_AFTER services", () => {
    expect(code(check("start", service({ paymentMode: "PAY_AFTER", paymentStatus: "PENDING" }), primary))).toBe("OK");
  });
  it("refuses people who are not the primary", () => {
    expect(code(check("start", service(), coTech))).toBe("FORBIDDEN");
    expect(code(check("start", service(), stranger))).toBe("FORBIDDEN");
    expect(code(check("start", service(), coordinator))).toBe("FORBIDDEN");
    expect(code(check("start", service(), admin))).toBe("FORBIDDEN");
  });
  it("refuses when not ASSIGNED", () => {
    expect(code(check("start", service({ status: "IN_PROGRESS" }), primary))).toBe("INVALID_STATUS");
  });
});

describe("pre-check and post-check", () => {
  const running = service({ status: "IN_PROGRESS" });
  it("allows the pre-check once", () => {
    expect(code(check("pre-check", running, primary))).toBe("OK");
    expect(code(check("pre-check", { ...running, hasPre: true }, primary))).toBe("ALREADY_SAVED");
  });
  it("needs the pre-check before the post-check (PRE_CHECK_MISSING)", () => {
    expect(code(check("post-check", running, primary))).toBe("PRE_CHECK_MISSING");
    expect(code(check("post-check", { ...running, hasPre: true }, primary))).toBe("OK");
  });
  it("allows the post-check once", () => {
    expect(code(check("post-check", { ...running, hasPre: true, hasPost: true }, primary))).toBe("ALREADY_SAVED");
  });
  it("only in IN_PROGRESS, only for the primary", () => {
    expect(code(check("pre-check", service(), primary))).toBe("INVALID_STATUS");
    expect(code(check("pre-check", running, coTech))).toBe("FORBIDDEN");
  });
});

describe("hold request, approve, decline, resume", () => {
  const running = service({ status: "IN_PROGRESS" });
  const pendingHold = ctx({ pendingRequests: [{ type: "HOLD" }] });
  it("primary can request a hold once at a time", () => {
    expect(code(check("request-hold", running, primary))).toBe("OK");
    expect(code(check("request-hold", running, primary, pendingHold))).toBe("REQUEST_PENDING");
    expect(code(check("request-hold", service(), primary))).toBe("INVALID_STATUS");
  });
  it("only the service's client decides a pending hold", () => {
    expect(code(check("approve-hold", running, client, pendingHold))).toBe("OK");
    expect(code(check("decline-hold", running, client, pendingHold))).toBe("OK");
    expect(code(check("approve-hold", running, otherClient, pendingHold))).toBe("FORBIDDEN");
    expect(code(check("approve-hold", running, coordinator, pendingHold))).toBe("FORBIDDEN");
    expect(code(check("approve-hold", running, client))).toBe("NOT_FOUND");
  });
  it("resume only from ON_HOLD by the primary", () => {
    expect(code(check("resume", service({ status: "ON_HOLD" }), primary))).toBe("OK");
    expect(code(check("resume", running, primary))).toBe("INVALID_STATUS");
    expect(code(check("resume", service({ status: "ON_HOLD" }), client))).toBe("FORBIDDEN");
  });
});

describe("complete", () => {
  const running = service({ status: "IN_PROGRESS" });
  it("needs both checklists (CHECKLISTS_MISSING)", () => {
    expect(code(check("complete", running, primary))).toBe("CHECKLISTS_MISSING");
    expect(code(check("complete", { ...running, hasPre: true }, primary))).toBe("CHECKLISTS_MISSING");
    expect(code(check("complete", { ...running, hasPre: true, hasPost: true }, primary))).toBe("OK");
  });
  it("refuses a service on hold", () => {
    expect(code(check("complete", service({ status: "ON_HOLD", hasPre: true, hasPost: true }), primary))).toBe("INVALID_STATUS");
  });
});

describe("cancel", () => {
  it("lets the client cancel UNASSIGNED and ASSIGNED only", () => {
    expect(code(check("cancel", service({ status: "UNASSIGNED" }), client))).toBe("OK");
    expect(code(check("cancel", service(), client))).toBe("OK");
    expect(code(check("cancel", service({ status: "IN_PROGRESS" }), client))).toBe("INVALID_STATUS");
    expect(code(check("cancel", service({ status: "ON_HOLD" }), client))).toBe("INVALID_STATUS");
  });
  it("lets staff cancel any non-final status", () => {
    for (const status of ["UNASSIGNED", "ASSIGNED", "IN_PROGRESS", "ON_HOLD"] as const) {
      expect(code(check("cancel", service({ status }), coordinator))).toBe("OK");
    }
    expect(code(check("cancel", service({ status: "COMPLETED" }), admin))).toBe("INVALID_STATUS");
    expect(code(check("cancel", service({ status: "CANCELLED" }), admin))).toBe("INVALID_STATUS");
  });
  it("refuses another client and technicians", () => {
    expect(code(check("cancel", service(), otherClient))).toBe("FORBIDDEN");
    expect(code(check("cancel", service(), primary))).toBe("FORBIDDEN");
  });
  it("needs a reason, and a note for OTHER (VALIDATION_ERROR)", () => {
    expect(code(check("cancel", service(), client, ctx({ cancel: {} })))).toBe("VALIDATION_ERROR");
    expect(code(check("cancel", service(), client, ctx({ cancel: { reason: "CHANGE_OF_PLANS" } })))).toBe("OK");
    expect(code(check("cancel", service(), client, ctx({ cancel: { reason: "OTHER" } })))).toBe("VALIDATION_ERROR");
    expect(code(check("cancel", service(), client, ctx({ cancel: { reason: "OTHER", note: "  " } })))).toBe("VALIDATION_ERROR");
    expect(code(check("cancel", service(), client, ctx({ cancel: { reason: "OTHER", note: "Family visit" } })))).toBe("OK");
  });
});

describe("request-cancel and request-co-tech", () => {
  it("request-cancel in ASSIGNED, IN_PROGRESS and ON_HOLD, once at a time", () => {
    for (const status of ["ASSIGNED", "IN_PROGRESS", "ON_HOLD"] as const) {
      expect(code(check("request-cancel", service({ status }), primary))).toBe("OK");
    }
    expect(code(check("request-cancel", service({ status: "UNASSIGNED" }), primary))).toBe("INVALID_STATUS");
    expect(code(check("request-cancel", service(), primary, ctx({ pendingRequests: [{ type: "CANCEL" }] })))).toBe("REQUEST_PENDING");
  });
  it("request-co-tech in ASSIGNED and IN_PROGRESS only", () => {
    expect(code(check("request-co-tech", service(), primary))).toBe("OK");
    expect(code(check("request-co-tech", service({ status: "ON_HOLD" }), primary))).toBe("INVALID_STATUS");
    expect(code(check("request-co-tech", service(), primary, ctx({ pendingRequests: [{ type: "CO_TECH" }] })))).toBe("REQUEST_PENDING");
  });
  it("a pending request of another type does not block", () => {
    expect(code(check("request-co-tech", service(), primary, ctx({ pendingRequests: [{ type: "CANCEL" }] })))).toBe("OK");
  });
});

describe("review", () => {
  it("is allowed once the post check is saved, or when completed", () => {
    expect(code(check("review", service({ status: "IN_PROGRESS", hasPre: true }), client))).toBe("REVIEW_NOT_ALLOWED");
    expect(code(check("review", service({ status: "IN_PROGRESS", hasPre: true, hasPost: true }), client))).toBe("OK");
    expect(code(check("review", service({ status: "COMPLETED" }), client))).toBe("OK");
  });
  it("is not allowed in other statuses", () => {
    expect(code(check("review", service({ status: "ASSIGNED" }), client))).toBe("REVIEW_NOT_ALLOWED");
    expect(code(check("review", service({ status: "CANCELLED" }), client))).toBe("REVIEW_NOT_ALLOWED");
  });
  it("only once, and only by the service's client", () => {
    expect(code(check("review", service({ status: "COMPLETED", hasReview: true }), client))).toBe("ALREADY_REVIEWED");
    expect(code(check("review", service({ status: "COMPLETED" }), otherClient))).toBe("FORBIDDEN");
    expect(code(check("review", service({ status: "COMPLETED" }), primary))).toBe("FORBIDDEN");
  });
});

describe("pay", () => {
  it("PAY_BEFORE: from booking until the start", () => {
    expect(code(check("pay", service({ status: "UNASSIGNED", paymentMode: "PAY_BEFORE" }), client))).toBe("OK");
    expect(code(check("pay", service({ paymentMode: "PAY_BEFORE" }), client))).toBe("OK");
    expect(code(check("pay", service({ status: "IN_PROGRESS", paymentMode: "PAY_BEFORE" }), client))).toBe("PAYMENT_NOT_ALLOWED");
  });
  it("PAY_AFTER: only after completion", () => {
    expect(code(check("pay", service({ status: "COMPLETED" }), client))).toBe("OK");
    expect(code(check("pay", service(), client))).toBe("PAYMENT_NOT_ALLOWED");
  });
  it("never when already paid or cancelled", () => {
    expect(code(check("pay", service({ status: "COMPLETED", paymentStatus: "PAID" }), client))).toBe("PAYMENT_NOT_ALLOWED");
    expect(code(check("pay", service({ status: "CANCELLED", paymentMode: "PAY_BEFORE" }), client))).toBe("PAYMENT_NOT_ALLOWED");
  });
  it("only the client", () => {
    expect(code(check("pay", service({ status: "COMPLETED" }), coordinator))).toBe("FORBIDDEN");
  });
});

describe("chat and track", () => {
  it("chat is for the client, primary and co-technicians while active", () => {
    for (const actor of [client, primary, coTech]) {
      expect(code(check("chat", service(), actor))).toBe("OK");
    }
    expect(code(check("chat", service(), stranger))).toBe("FORBIDDEN");
    expect(code(check("chat", service(), coordinator))).toBe("FORBIDDEN");
    expect(code(check("chat", service({ status: "COMPLETED" }), client))).toBe("CHAT_CLOSED");
    expect(code(check("chat", service({ status: "UNASSIGNED" }), client))).toBe("CHAT_CLOSED");
  });
  it("track is for the client and staff, once the window is open", () => {
    expect(code(check("track", service(), client))).toBe("OK");
    expect(code(check("track", service(), coordinator))).toBe("OK");
    expect(code(check("track", service(), primary))).toBe("FORBIDDEN");
    const early = ctx({ now: new Date("2026-12-08T07:00:00Z") });
    expect(code(check("track", service(), client, early))).toBe("LOCATION_WINDOW_CLOSED");
    expect(code(check("track", service({ status: "COMPLETED" }), client))).toBe("INVALID_STATUS");
  });
});

describe("allowedActionsFor", () => {
  const a = (s: ServiceFacts, actor: Actor, c = ctx()) => allowedActionsFor(s, actor, c);

  it("gives the primary start and the request actions on an assigned service", () => {
    expect(a(service(), primary)).toEqual(["start", "request-cancel", "request-co-tech", "chat"]);
  });
  it("gives the client cancel, pay (pay-before), chat and track", () => {
    expect(a(service({ paymentMode: "PAY_BEFORE" }), client)).toEqual(["cancel", "pay", "chat", "track"]);
  });
  it("gives staff the management actions", () => {
    expect(a(service(), coordinator)).toEqual(["assign", "unassign", "add-co-tech", "change-times", "cancel", "track"]);
  });
  it("gives a co-technician only chat", () => {
    expect(a(service(), coTech)).toEqual(["chat"]);
  });
  it("gives a person who is not involved nothing", () => {
    expect(a(service(), stranger)).toEqual([]);
  });
  it("gives the client approve and decline hold when a hold is pending", () => {
    const list = a(service({ status: "IN_PROGRESS" }), client, ctx({ pendingRequests: [{ type: "HOLD" }] }));
    expect(list).toEqual(expect.arrayContaining(["approve-hold", "decline-hold"]));
  });
  it("can be limited to actions that already have endpoints", () => {
    expect(allowedActionsFor(service(), primary, ctx(), ["start", "complete"])).toEqual(["start"]);
  });
  it("covers every action name exactly once", () => {
    expect(new Set(ACTIONS).size).toBe(ACTIONS.length);
  });
});
