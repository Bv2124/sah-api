import { createHash, randomBytes } from "node:crypto";

/** 64 random bytes, base64url – the refresh token given to the app. */
export const generateRefreshToken = (): string => randomBytes(64).toString("base64url");

/** Only this hash is stored in the database. */
export const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");
