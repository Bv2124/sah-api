// Error codes and statuses: docs/SPEC.md §15.
export const ERROR_STATUS = {
  VALIDATION_ERROR: 400,
  SIGNATURE_INVALID: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  ACCOUNT_DISABLED: 403,
  FORBIDDEN: 403,
  EXTENSION_NOT_ALLOWED: 403,
  LOCATION_WINDOW_CLOSED: 403,
  NOT_FOUND: 404,
  INVALID_STATUS: 409,
  TECHNICIAN_BUSY: 409,
  REQUEST_PENDING: 409,
  ALREADY_SAVED: 409,
  ALREADY_REVIEWED: 409,
  PAYMENT_NOT_ALLOWED: 409,
  HAS_ACTIVE_SERVICES: 409,
  CHAT_CLOSED: 409,
  IN_PAST: 422,
  END_BEFORE_START: 422,
  TOO_SHORT: 422,
  OUTSIDE_WINDOW: 422,
  OVERNIGHT_NOT_NEEDED: 422,
  TOO_LONG: 422,
  OVERNIGHT_TOO_LONG: 422,
  ASSIGNEE_NOT_ELIGIBLE: 422,
  TOO_EARLY: 422,
  PAYMENT_REQUIRED: 422,
  PRE_CHECK_MISSING: 422,
  NOTE_REQUIRED: 422,
  CHECKLISTS_MISSING: 422,
  REVIEW_NOT_ALLOWED: 422,
  NOT_ELIGIBLE_FOR_PROMOTION: 422,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  PAYMENTS_NOT_CONFIGURED: 503,
} as const;

export type ErrorCode = keyof typeof ERROR_STATUS;

/** An error the API turns into the standard error response. `extra` is merged into `error` (e.g. availableFrom). */
export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly fields?: Record<string, string>,
    readonly extra?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
    this.status = ERROR_STATUS[code];
  }
}

/** Turns a failed rule result (any code string) into an AppError. */
export function appErrorFromRule(code: string, message: string): AppError {
  const known = code in ERROR_STATUS ? (code as ErrorCode) : "VALIDATION_ERROR";
  return new AppError(known, message);
}
