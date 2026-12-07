import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import type { Role } from "../rules/types.js";

export interface TokenClaims {
  sub: string;
  role: Role;
  scope?: "socket";
}

export function signAccessToken(user: { id: string; role: Role }): string {
  return jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
    algorithm: "HS256",
    subject: user.id,
    expiresIn: env.ACCESS_TOKEN_MINUTES * 60,
  });
}

/** 5-minute token for browsers' sockets (phase W1). */
export function signSocketToken(user: { id: string; role: Role }): string {
  return jwt.sign({ role: user.role, scope: "socket" }, env.JWT_ACCESS_SECRET, {
    algorithm: "HS256",
    subject: user.id,
    expiresIn: 5 * 60,
  });
}

/** Returns the claims, or null for anything invalid or expired. */
export function verifyToken(token: string): TokenClaims | null {
  try {
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ["HS256"] });
    if (typeof decoded === "string" || !decoded.sub || typeof decoded["role"] !== "string") return null;
    const scope = decoded["scope"] === "socket" ? "socket" : undefined;
    return { sub: decoded.sub, role: decoded["role"] as Role, ...(scope ? { scope } : {}) };
  } catch {
    return null;
  }
}
