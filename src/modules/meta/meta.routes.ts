import { Router } from "express";
import { env } from "../../config/env.js";
import {
  STANDARD_MAX_DURATION_MINUTES,
  MIN_DURATION_MINUTES,
  MIN_LEAD_MINUTES,
  WINDOW_END,
  WINDOW_START,
} from "../../config/booking.js";
import { CHECKLIST_TEMPLATE } from "../../config/checklist.js";
import {
  CANCEL_REASON_LABELS,
  PAYMENT_MODE_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYOUT_STATUS_LABELS,
  PRIORITY_LABELS,
  REQUEST_TYPE_LABELS,
  ROLE_LABELS,
  SERVICE_STATUS_LABELS,
  SERVICE_TYPE_LABELS,
} from "../../config/labels.js";
import { asyncHandler } from "../../lib/asyncHandler.js";
import { prisma } from "../../lib/prisma.js";

const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

export const metaRoutes = Router();

// Public: the sign-up and booking screens need this before or without a sign-in.
metaRoutes.get(
  "/",
  asyncHandler(async (_req, res) => {
    const regions = await prisma.region.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    });
    res.json({
      roles: options(ROLE_LABELS),
      serviceTypes: options(SERVICE_TYPE_LABELS),
      priorities: options(PRIORITY_LABELS),
      paymentModes: options(PAYMENT_MODE_LABELS),
      serviceStatuses: options(SERVICE_STATUS_LABELS),
      paymentStatuses: options(PAYMENT_STATUS_LABELS),
      payoutStatuses: options(PAYOUT_STATUS_LABELS),
      requestTypes: options(REQUEST_TYPE_LABELS),
      cancelReasons: Object.entries(CANCEL_REASON_LABELS).map(([value, label]) => ({
        value,
        label,
        noteRequired: value === "OTHER",
      })),
      checklistTemplate: CHECKLIST_TEMPLATE,
      bookingWindow: {
        start: WINDOW_START,
        end: WINDOW_END,
        minDurationMinutes: MIN_DURATION_MINUTES,
        standardMaxDurationMinutes: STANDARD_MAX_DURATION_MINUTES,
        minLeadMinutes: MIN_LEAD_MINUTES,
      },
      timezone: env.APP_TIMEZONE,
      regions,
    });
  }),
);
