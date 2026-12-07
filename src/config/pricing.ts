// PLACEHOLDER values for the demo – set real prices before going live (docs/SPEC.md §4, §11, §16).
// All money is in integer paise.
import type { ServiceType } from "../rules/types.js";

// PLACEHOLDER
export const HOURLY_RATE_PAISE: Record<ServiceType, number> = {
  HOUSEHOLD: 25000,
  MEAL_PREP: 25000,
  GARDENING: 30000,
  ELDER_CARE: 35000,
  OTHER: 25000,
};

// PLACEHOLDER – overnight visits cost 1.5x
export const OVERNIGHT_MULTIPLIER = 1.5;

// PLACEHOLDER – the technician's share of the service amount
export const TECH_SHARE = 0.7;
