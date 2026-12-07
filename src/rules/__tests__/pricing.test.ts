import { describe, expect, it } from "vitest";
import { formatRupees, payoutFor, priceFor } from "../pricing.js";

describe("priceFor", () => {
  it("prices a 2-hour household visit at 2 x the hourly rate", () => {
    expect(priceFor({ type: "HOUSEHOLD", durationMinutes: 120, overnight: false })).toBe(50000);
  });

  it("prices by minute and rounds to a whole paisa", () => {
    // 30000 paise/hour x 45 min = 22500
    expect(priceFor({ type: "GARDENING", durationMinutes: 45, overnight: false })).toBe(22500);
    // 25000 x 40 / 60 = 16666.67 → 16667
    expect(priceFor({ type: "OTHER", durationMinutes: 40, overnight: false })).toBe(16667);
  });

  it("uses a higher rate for elder care", () => {
    expect(priceFor({ type: "ELDER_CARE", durationMinutes: 60, overnight: false })).toBe(35000);
  });

  it("multiplies overnight visits by 1.5", () => {
    expect(priceFor({ type: "HOUSEHOLD", durationMinutes: 240, overnight: true })).toBe(150000);
    expect(
      priceFor({ type: "HOUSEHOLD", durationMinutes: 240, overnight: true }),
    ).toBeGreaterThan(priceFor({ type: "HOUSEHOLD", durationMinutes: 240, overnight: false }));
  });
});

describe("payoutFor", () => {
  it("is 70% of the amount, rounded", () => {
    expect(payoutFor(100000)).toBe(70000);
    expect(payoutFor(16667)).toBe(11667);
  });
});

describe("formatRupees", () => {
  it("shows rupees with two decimals", () => {
    expect(formatRupees(123400)).toBe("₹1,234.00");
    expect(formatRupees(5)).toBe("₹0.05");
  });
});
