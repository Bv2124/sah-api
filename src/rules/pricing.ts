// Pricing and payouts (docs/SPEC.md §4, §11). Pure. Money is integer paise.
import { HOURLY_RATE_PAISE, OVERNIGHT_MULTIPLIER, TECH_SHARE } from "../config/pricing.js";
import type { ServiceType } from "./types.js";

export function priceFor(input: {
  type: ServiceType;
  durationMinutes: number;
  overnight: boolean;
}): number {
  let amount = Math.round((HOURLY_RATE_PAISE[input.type] * input.durationMinutes) / 60);
  if (input.overnight) amount = Math.round(amount * OVERNIGHT_MULTIPLIER);
  return amount;
}

/** The primary technician's payout for a completed service. */
export function payoutFor(amountPaise: number): number {
  return Math.round(amountPaise * TECH_SHARE);
}

/** 123400 → "₹1,234.00" (Indian digit grouping is not used; the project shows ₹1,234.00). */
export function formatRupees(paise: number): string {
  const rupees = Math.trunc(paise / 100);
  const rest = String(Math.abs(paise % 100)).padStart(2, "0");
  return `₹${rupees.toLocaleString("en-US")}.${rest}`;
}
