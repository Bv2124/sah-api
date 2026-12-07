import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import type { Request, RequestHandler } from "express";

function limiter(options: { windowMs: number; limit: number; key?: (req: Request) => string }): RequestHandler {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: (req) => options.key?.(req) ?? ipKeyGenerator(req.ip ?? ""),
    handler: (_req, res) => {
      res.status(429).json({
        error: { code: "RATE_LIMITED", message: "Too many attempts. Please wait a few minutes and try again." },
      });
    },
  });
}

const emailOf = (req: Request): string => {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return typeof email === "string" ? email.trim().toLowerCase().slice(0, 254) : "";
};

/** 10 sign-in attempts per 15 minutes per IP + email (docs/SPEC.md §13). */
export const loginLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  key: (req) => `${ipKeyGenerator(req.ip ?? "")}|${emailOf(req)}`,
});

/** 10 sign-ups per hour per IP. */
export const registerLimiter = limiter({ windowMs: 60 * 60 * 1000, limit: 10 });

/** Refresh calls: generous, but not unlimited. */
export const refreshLimiter = limiter({ windowMs: 15 * 60 * 1000, limit: 60 });

/** A broad safety net for every /api route. */
export const generalLimiter = limiter({ windowMs: 60 * 1000, limit: 300 });
