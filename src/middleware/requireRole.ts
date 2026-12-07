import type { RequestHandler } from "express";
import { AppError } from "../lib/errors.js";
import type { Role } from "../rules/types.js";

/** Allows the listed roles. ADMIN always passes. Use after `auth`. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    const role = req.user?.role;
    if (!role) {
      next(new AppError("UNAUTHENTICATED", "Please sign in to continue."));
      return;
    }
    if (role === "ADMIN" || roles.includes(role)) {
      next();
      return;
    }
    next(new AppError("FORBIDDEN", "You don't have permission to do that."));
  };
}
