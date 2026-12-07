import type { RequestHandler } from "express";
import { AppError } from "../lib/errors.js";
import { verifyToken } from "../lib/jwt.js";
import type { Role } from "../rules/types.js";

export interface AuthUser {
  id: string;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

/** Requires "Authorization: Bearer <access token>" and sets req.user. Socket tokens are not accepted here. */
export const auth: RequestHandler = (req, _res, next) => {
  const header = req.header("authorization") ?? "";
  const match = /^Bearer (.+)$/i.exec(header);
  const claims = match?.[1] ? verifyToken(match[1]) : null;
  if (!claims || claims.scope === "socket") {
    next(new AppError("UNAUTHENTICATED", "Please sign in to continue."));
    return;
  }
  req.user = { id: claims.sub, role: claims.role };
  next();
};

/** The signed-in user. Only call after the `auth` middleware. */
export function currentUser(req: { user?: AuthUser }): AuthUser {
  if (!req.user) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return req.user;
}
