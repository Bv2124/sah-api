import { describe, expect, it } from "vitest";
import { firstSlotStart } from "../slots.js";

const TZ = "Asia/Kolkata";
// helper: IST wall-clock → UTC instant
const ist = (iso: string) => new Date(new Date(`${iso}Z`).getTime() - 330 * 60000);

describe("firstSlotStart (seed service c)", () => {
  it("rounds up to the next half hour after 90 minutes", () => {
    expect(firstSlotStart(ist("2026-12-07T10:10:00"), TZ)).toEqual({ date: "2026-12-07", time: "12:00" });
    expect(firstSlotStart(ist("2026-12-07T10:20:00"), TZ)).toEqual({ date: "2026-12-07", time: "12:00" });
    expect(firstSlotStart(ist("2026-12-07T10:31:00"), TZ)).toEqual({ date: "2026-12-07", time: "12:30" });
  });

  it("keeps an exact half hour as it is", () => {
    expect(firstSlotStart(ist("2026-12-07T10:30:00"), TZ)).toEqual({ date: "2026-12-07", time: "12:00" });
  });

  it("moves to tomorrow 06:00 late in the evening", () => {
    expect(firstSlotStart(ist("2026-12-07T20:00:00"), TZ)).toEqual({ date: "2026-12-08", time: "06:00" });
    expect(firstSlotStart(ist("2026-12-07T23:50:00"), TZ)).toEqual({ date: "2026-12-08", time: "06:00" });
  });

  it("allows 21:00 as the latest start", () => {
    expect(firstSlotStart(ist("2026-12-07T19:30:00"), TZ)).toEqual({ date: "2026-12-07", time: "21:00" });
  });

  it("uses 06:00 the same day in the early hours", () => {
    expect(firstSlotStart(ist("2026-12-07T01:00:00"), TZ)).toEqual({ date: "2026-12-07", time: "06:00" });
  });

  it("handles a time just after midnight in Asia/Kolkata", () => {
    expect(firstSlotStart(ist("2026-12-07T00:05:00"), TZ)).toEqual({ date: "2026-12-07", time: "06:00" });
  });
});
