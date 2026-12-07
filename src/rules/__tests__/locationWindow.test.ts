import { describe, expect, it } from "vitest";
import { locationWindow } from "../locationWindow.js";

const startAt = new Date("2026-12-08T10:00:00Z");

describe("locationWindow", () => {
  it("is closed more than 2 hours before the start", () => {
    const r = locationWindow({ status: "ASSIGNED", startAt }, new Date("2026-12-08T07:59:59Z"));
    expect(r.open).toBe(false);
    expect(r.availableFrom.toISOString()).toBe("2026-12-08T08:00:00.000Z");
  });

  it("opens exactly 2 hours before the start", () => {
    expect(locationWindow({ status: "ASSIGNED", startAt }, new Date("2026-12-08T08:00:00Z")).open).toBe(true);
  });

  it("stays open while in progress or on hold, even after the end time", () => {
    const late = new Date("2026-12-08T20:00:00Z");
    expect(locationWindow({ status: "IN_PROGRESS", startAt }, late).open).toBe(true);
    expect(locationWindow({ status: "ON_HOLD", startAt }, late).open).toBe(true);
  });

  it("is closed for unassigned, completed and cancelled services", () => {
    const now = new Date("2026-12-08T10:30:00Z");
    for (const status of ["UNASSIGNED", "COMPLETED", "CANCELLED"] as const) {
      expect(locationWindow({ status, startAt }, now).open).toBe(false);
    }
  });
});
