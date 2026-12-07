import { describe, expect, it } from "vitest";
import { busyMessage, canBeCoTech, canBePrimary, findOverlap, type BusyService } from "../assignment.js";

const svc = (over: Partial<BusyService> & Pick<BusyService, "id">): BusyService => ({
  number: 12,
  status: "ASSIGNED",
  startAt: new Date("2026-12-08T04:30:00Z"),
  endAt: new Date("2026-12-08T06:30:00Z"),
  ...over,
});

describe("canBePrimary", () => {
  it("accepts an active technician", () => {
    expect(canBePrimary({ role: "TECHNICIAN", isActive: true }, { isSample: false })).toEqual({ ok: true });
  });

  it("rejects a trainee on a normal service", () => {
    const r = canBePrimary({ role: "TRAINEE", isActive: true }, { isSample: false });
    expect(r).toMatchObject({ ok: false, code: "ASSIGNEE_NOT_ELIGIBLE" });
  });

  it("accepts a trainee on a sample service", () => {
    expect(canBePrimary({ role: "TRAINEE", isActive: true }, { isSample: true })).toEqual({ ok: true });
  });

  it("rejects a client, coordinator or admin", () => {
    for (const role of ["CLIENT", "COORDINATOR", "ADMIN"] as const) {
      expect(canBePrimary({ role, isActive: true }, { isSample: true })).toMatchObject({
        ok: false,
        code: "ASSIGNEE_NOT_ELIGIBLE",
      });
    }
  });

  it("rejects an inactive technician", () => {
    expect(canBePrimary({ role: "TECHNICIAN", isActive: false }, { isSample: false })).toMatchObject({
      ok: false,
    });
  });

  it("does not let a technician lead a sample service by accident of the flag", () => {
    // sample services accept trainees, but technicians remain valid too
    expect(canBePrimary({ role: "TECHNICIAN", isActive: true }, { isSample: true }).ok).toBe(true);
  });
});

describe("canBeCoTech", () => {
  const service = { primaryId: "p1", assigneeIds: ["p1", "c1"] };

  it("accepts an active technician or trainee who is not on the service", () => {
    expect(canBeCoTech({ id: "u1", role: "TECHNICIAN", isActive: true }, service).ok).toBe(true);
    expect(canBeCoTech({ id: "u2", role: "TRAINEE", isActive: true }, service).ok).toBe(true);
  });

  it("rejects the primary and people already on the service", () => {
    expect(canBeCoTech({ id: "p1", role: "TECHNICIAN", isActive: true }, service).ok).toBe(false);
    expect(canBeCoTech({ id: "c1", role: "TRAINEE", isActive: true }, service).ok).toBe(false);
  });

  it("rejects inactive people and other roles", () => {
    expect(canBeCoTech({ id: "u1", role: "TECHNICIAN", isActive: false }, service).ok).toBe(false);
    expect(canBeCoTech({ id: "u1", role: "CLIENT", isActive: true }, service)).toMatchObject({
      ok: false,
      code: "ASSIGNEE_NOT_ELIGIBLE",
    });
  });
});

describe("findOverlap", () => {
  const window = {
    startAt: new Date("2026-12-08T05:00:00Z"),
    endAt: new Date("2026-12-08T07:00:00Z"),
  };

  it("finds a partly overlapping service", () => {
    expect(findOverlap(window, [svc({ id: "a" })])?.id).toBe("a");
  });

  it("treats back-to-back services as not overlapping ([start, end) windows)", () => {
    const after = svc({
      id: "b",
      startAt: new Date("2026-12-08T07:00:00Z"),
      endAt: new Date("2026-12-08T09:00:00Z"),
    });
    const before = svc({
      id: "c",
      startAt: new Date("2026-12-08T03:00:00Z"),
      endAt: new Date("2026-12-08T05:00:00Z"),
    });
    expect(findOverlap(window, [after, before])).toBeNull();
  });

  it("ignores completed, cancelled and unassigned services", () => {
    const list = (["COMPLETED", "CANCELLED", "UNASSIGNED"] as const).map((status, i) =>
      svc({ id: `x${i}`, status }),
    );
    expect(findOverlap(window, list)).toBeNull();
  });

  it("counts in-progress and on-hold services", () => {
    expect(findOverlap(window, [svc({ id: "a", status: "IN_PROGRESS" })])?.id).toBe("a");
    expect(findOverlap(window, [svc({ id: "a", status: "ON_HOLD" })])?.id).toBe("a");
  });

  it("ignores the service being changed", () => {
    expect(findOverlap(window, [svc({ id: "same" })], "same")).toBeNull();
  });
});

describe("busyMessage", () => {
  it("names the service code and the time", () => {
    const msg = busyMessage(svc({ id: "a", number: 12 }), "Asia/Kolkata");
    expect(msg).toBe("This person already has SAH-000012 on Tue 8 Dec, 10:00–12:00.");
  });
});
