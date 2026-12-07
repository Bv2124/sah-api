import { describe, expect, it } from "vitest";
import { validateBooking, type BookingTimesInput } from "../bookingRules.js";

const TZ = "Asia/Kolkata";
// 2026-12-07 10:00 in Asia/Kolkata (04:30 UTC)
const NOW = new Date("2026-12-07T04:30:00Z");

function book(
  startTime: string,
  endTime: string,
  extra: Partial<BookingTimesInput> = {},
  now: Date = NOW,
) {
  return validateBooking(
    {
      serviceDate: "2026-12-08",
      startTime,
      endTime,
      overnight: false,
      extensionApproved: false,
      ...extra,
    },
    now,
    TZ,
  );
}
const codes = (r: ReturnType<typeof book>) => r.errors.map((e) => e.code);

describe("validateBooking – valid bookings", () => {
  it("accepts a normal 2-hour visit and converts to UTC", () => {
    const r = book("10:00", "12:00");
    expect(r.ok).toBe(true);
    expect(r.errors).toEqual([]);
    expect(r.durationMinutes).toBe(120);
    expect(r.startAt.toISOString()).toBe("2026-12-08T04:30:00.000Z");
    expect(r.endAt.toISOString()).toBe("2026-12-08T06:30:00.000Z");
  });

  it("allows a start at exactly 06:00 (boundary)", () => {
    expect(book("06:00", "08:00").ok).toBe(true);
  });

  it("allows an end at exactly 22:00 (boundary)", () => {
    expect(book("20:00", "22:00").ok).toBe(true);
  });

  it("allows exactly 30 minutes and exactly 4 hours", () => {
    expect(book("10:00", "10:30").ok).toBe(true);
    expect(book("10:00", "14:00").ok).toBe(true);
  });

  it("allows a full-window 16-hour visit only with extension approved", () => {
    expect(codes(book("06:00", "22:00"))).toEqual(["TOO_LONG"]);
    expect(book("06:00", "22:00", { extensionApproved: true }).ok).toBe(true);
  });
});

describe("validateBooking – B1 IN_PAST", () => {
  it("accepts a start exactly 1 hour from now", () => {
    // now 09:00 IST (03:30Z), start 10:00 IST
    const r = book("10:00", "11:00", { serviceDate: "2026-12-07" }, new Date("2026-12-07T03:30:00Z"));
    expect(r.ok).toBe(true);
  });

  it("rejects a start 1 minute under 1 hour from now", () => {
    const r = book("10:00", "11:00", { serviceDate: "2026-12-07" }, new Date("2026-12-07T03:31:00Z"));
    expect(codes(r)).toEqual(["IN_PAST"]);
    expect(r.errors[0]?.field).toBe("startTime");
  });

  it("rejects a date in the past", () => {
    expect(codes(book("10:00", "12:00", { serviceDate: "2026-12-01" }))).toEqual(["IN_PAST"]);
  });
});

describe("validateBooking – B2 END_BEFORE_START and B3 TOO_SHORT", () => {
  it("rejects an end before the start without the overnight switch", () => {
    const r = book("14:00", "12:00");
    expect(codes(r)).toEqual(["END_BEFORE_START"]);
    expect(r.errors[0]?.field).toBe("endTime");
  });

  it("rejects an end equal to the start", () => {
    expect(codes(book("10:00", "10:00"))).toEqual(["END_BEFORE_START"]);
  });

  it("rejects a 20-minute visit", () => {
    const r = book("10:00", "10:20");
    expect(codes(r)).toEqual(["TOO_SHORT"]);
    expect(r.errors[0]?.message).toBe("Visits must be at least 30 minutes.");
  });

  it("rejects 29 minutes but accepts 30", () => {
    expect(codes(book("10:00", "10:29"))).toEqual(["TOO_SHORT"]);
    expect(book("10:00", "10:30").ok).toBe(true);
  });
});

describe("validateBooking – B4 OUTSIDE_WINDOW", () => {
  it("rejects a start at 05:59", () => {
    const r = book("05:59", "08:00");
    expect(codes(r)).toEqual(["OUTSIDE_WINDOW"]);
    expect(r.errors[0]?.field).toBe("startTime");
  });

  it("rejects an end at 22:01", () => {
    const r = book("20:00", "22:01");
    expect(codes(r)).toEqual(["OUTSIDE_WINDOW"]);
    expect(r.errors[0]?.field).toBe("endTime");
  });

  it("rejects 05:00–07:00 without overnight and shows the window message", () => {
    const r = book("05:00", "07:00");
    expect(codes(r)).toEqual(["OUTSIDE_WINDOW"]);
    expect(r.errors[0]?.message).toContain("06:00 and 22:00");
  });

  it("reports both times when both are outside the window", () => {
    const r = book("05:00", "23:00", { extensionApproved: true });
    expect(r.errors.filter((e) => e.code === "OUTSIDE_WINDOW").map((e) => e.field)).toEqual([
      "startTime",
      "endTime",
    ]);
  });
});

describe("validateBooking – B5 OVERNIGHT_NOT_NEEDED", () => {
  it("rejects overnight ON for a visit inside 06:00–22:00", () => {
    const r = book("10:00", "12:00", { overnight: true });
    expect(codes(r)).toEqual(["OVERNIGHT_NOT_NEEDED"]);
    expect(r.errors[0]?.field).toBe("overnight");
  });

  it("accepts overnight ON for 05:00–07:00 (starts before the window)", () => {
    const r = book("05:00", "07:00", { overnight: true });
    expect(r.ok).toBe(true);
    expect(r.durationMinutes).toBe(120);
  });

  it("accepts overnight ON when the visit ends after 22:00 on the same day", () => {
    expect(book("20:00", "23:00", { overnight: true }).ok).toBe(true);
  });
});

describe("validateBooking – overnight visits past midnight", () => {
  it("accepts 22:00–02:00 with overnight and ends the next day", () => {
    const r = book("22:00", "02:00", { overnight: true });
    expect(r.ok).toBe(true);
    expect(r.durationMinutes).toBe(240);
    expect(r.startAt.toISOString()).toBe("2026-12-08T16:30:00.000Z");
    expect(r.endAt.toISOString()).toBe("2026-12-08T20:30:00.000Z");
  });

  it("does not apply the 4-hour cap to overnight visits", () => {
    const r = book("20:00", "08:00", { overnight: true });
    expect(r.ok).toBe(true);
    expect(r.durationMinutes).toBe(720);
  });

  it("handles a start just after midnight in Asia/Kolkata (UTC date differs)", () => {
    const r = book("00:30", "03:30", { overnight: true });
    expect(r.ok).toBe(true);
    // 00:30 IST on 8 Dec is 19:00 UTC on 7 Dec
    expect(r.startAt.toISOString()).toBe("2026-12-07T19:00:00.000Z");
  });

  it("accepts a start at 23:30 IST on a date whose UTC day is the same", () => {
    const r = book("23:30", "05:30", { overnight: true });
    expect(r.ok).toBe(true);
    expect(r.startAt.toISOString()).toBe("2026-12-08T18:00:00.000Z");
    expect(r.endAt.toISOString()).toBe("2026-12-09T00:00:00.000Z");
  });

  it("computes the lead time correctly near midnight in Asia/Kolkata", () => {
    // now = 23:30 IST on 7 Dec (18:00Z). Start 00:15 IST on 8 Dec is only 45 min away.
    const now = new Date("2026-12-07T18:00:00Z");
    expect(codes(book("00:15", "02:00", { overnight: true }, now))).toEqual(["IN_PAST"]);
    // Start 06:00 IST on 8 Dec is 6.5 hours away.
    expect(book("06:00", "08:00", {}, now).ok).toBe(true);
  });

  it("crosses a month boundary", () => {
    const r = validateBooking(
      { serviceDate: "2026-12-31", startTime: "22:00", endTime: "06:00", overnight: true, extensionApproved: false },
      NOW,
      TZ,
    );
    expect(r.ok).toBe(true);
    expect(r.endAt.toISOString()).toBe("2027-01-01T00:30:00.000Z");
  });

  it("treats an equal start and end with overnight as exactly 24 hours (allowed by B7's '> 24 hours')", () => {
    const r = book("10:00", "10:00", { overnight: true });
    expect(r.durationMinutes).toBe(1440);
    expect(codes(r)).toEqual([]);
  });
});

describe("validateBooking – B6 TOO_LONG", () => {
  it("rejects a 5-hour daytime visit with the 4-hour message", () => {
    const r = book("10:00", "15:00");
    expect(codes(r)).toEqual(["TOO_LONG"]);
    expect(r.errors[0]?.message).toContain("up to 4 hours");
  });

  it("rejects 4 hours 1 minute", () => {
    expect(codes(book("10:00", "14:01"))).toEqual(["TOO_LONG"]);
  });

  it("accepts a 5-hour visit when extension is approved", () => {
    expect(book("10:00", "15:00", { extensionApproved: true }).ok).toBe(true);
  });
});

describe("validateBooking – several errors at once", () => {
  it("collects every error in rule order", () => {
    // start in the past, end before start, outside the window
    const r = book("05:00", "04:00", { serviceDate: "2026-12-01" });
    expect(codes(r)).toEqual(["IN_PAST", "END_BEFORE_START", "OUTSIDE_WINDOW"]);
    expect(r.ok).toBe(false);
  });
});
