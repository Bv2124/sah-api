import { addDays, addHours } from "date-fns";
import { env } from "../../config/env.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { writeAudit } from "../../lib/audit.js";
import { AppError } from "../../lib/errors.js";
import { signAccessToken } from "../../lib/jwt.js";
import { DUMMY_HASH, hashPassword, verifyPassword } from "../../lib/password.js";
import { prisma } from "../../lib/prisma.js";
import { generateRefreshToken, hashToken } from "../../lib/tokens.js";
import type { Role } from "../../rules/types.js";
import type { LoginBody, RegisterBody } from "./auth.schemas.js";

const userSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  regionId: true,
  isActive: true,
  region: { select: { id: true, name: true } },
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: Role;
  regionId: string | null;
  region: { id: string; name: string } | null;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

const toPublic = (u: UserRow): PublicUser => ({
  id: u.id,
  name: u.name,
  email: u.email,
  phone: u.phone,
  role: u.role,
  regionId: u.regionId,
  region: u.region,
});

type Db = Prisma.TransactionClient;

async function openSession(
  db: Db,
  user: UserRow,
  userAgent: string | undefined,
  now: Date,
  expiresAt?: Date,
): Promise<AuthResult> {
  const refreshToken = generateRefreshToken();
  await db.session.create({
    data: {
      userId: user.id,
      refreshTokenHash: hashToken(refreshToken),
      userAgent: userAgent?.slice(0, 255) ?? null,
      lastUsedAt: now,
      // A refreshed session keeps the original hard expiry, so SESSION_MAX_DAYS counts from sign-in.
      expiresAt: expiresAt ?? addDays(now, env.SESSION_MAX_DAYS),
    },
  });
  return { accessToken: signAccessToken(user), refreshToken, user: toPublic(user) };
}

const duplicate = (error: unknown): string[] | null => {
  const e = error as { code?: string; meta?: { target?: unknown }; cause?: { constraint?: { fields?: string[] } } };
  if (e?.code !== "P2002") return null;
  const target = e.meta?.target;
  if (Array.isArray(target)) return target as string[];
  if (typeof target === "string") return [target];
  return e.cause?.constraint?.fields ?? [];
};

export async function register(body: RegisterBody, userAgent: string | undefined): Promise<AuthResult> {
  const now = new Date();
  const passwordHash = await hashPassword(body.password);
  try {
    return await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name: body.name, email: body.email, phone: body.phone, passwordHash, role: "CLIENT" },
        select: userSelect,
      });
      await writeAudit(tx, { actorId: user.id, action: "auth.register", entityType: "User", entityId: user.id });
      return openSession(tx, user, userAgent, now);
    });
  } catch (error) {
    const fields = duplicate(error);
    if (fields) {
      const message: Record<string, string> = {};
      const mentions = (name: string) => fields.some((f) => f.includes(name));
      if (mentions("email") || fields.length === 0) message["email"] = "An account with this email already exists.";
      if (mentions("phone")) message["phone"] = "An account with this phone number already exists.";
      throw new AppError("VALIDATION_ERROR", "Please check the highlighted details.", message);
    }
    throw error;
  }
}

export async function login(body: LoginBody, userAgent: string | undefined): Promise<AuthResult> {
  const now = new Date();
  const found = await prisma.user.findUnique({
    where: { email: body.email },
    select: { ...userSelect, passwordHash: true },
  });
  // Always run one bcrypt comparison so the timing doesn't reveal whether the email exists.
  const passwordOk = await verifyPassword(body.password, found?.passwordHash ?? DUMMY_HASH);
  if (!found || !passwordOk) {
    throw new AppError("INVALID_CREDENTIALS", "Email or password is wrong.");
  }
  if (!found.isActive) {
    throw new AppError("ACCOUNT_DISABLED", "This account has been turned off. Please contact S@H.");
  }
  const { passwordHash: _unused, ...user } = found;
  void _unused;
  return prisma.$transaction(async (tx) => {
    await writeAudit(tx, { actorId: user.id, action: "auth.login", entityType: "User", entityId: user.id });
    return openSession(tx, user, userAgent, now);
  });
}

export async function refresh(refreshToken: string, userAgent: string | undefined): Promise<AuthResult> {
  const now = new Date();
  const unauthenticated = () => new AppError("UNAUTHENTICATED", "Your session has ended. Please sign in again.");
  const session = await prisma.session.findUnique({
    where: { refreshTokenHash: hashToken(refreshToken) },
    include: { user: { select: userSelect } },
  });
  if (!session || session.revokedAt) throw unauthenticated();
  const idleLimit = addHours(session.lastUsedAt, env.SESSION_IDLE_HOURS);
  if (session.expiresAt <= now || idleLimit <= now) throw unauthenticated();

  if (!session.user.isActive) {
    await prisma.session.updateMany({ where: { userId: session.userId, revokedAt: null }, data: { revokedAt: now } });
    throw new AppError("ACCOUNT_DISABLED", "This account has been turned off. Please contact S@H.");
  }

  return prisma.$transaction(async (tx) => {
    // Rotation: revoke the old token first. If another request already did, count is 0 and this one fails.
    const revoked = await tx.session.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: now },
    });
    if (revoked.count === 0) throw unauthenticated();
    return openSession(tx, session.user, userAgent, now, session.expiresAt);
  });
}

export async function logout(userId: string, refreshToken: string): Promise<void> {
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    // Only the caller's own session can be revoked with their token.
    const result = await tx.session.updateMany({
      where: { refreshTokenHash: hashToken(refreshToken), userId, revokedAt: null },
      data: { revokedAt: now },
    });
    if (result.count > 0) {
      await writeAudit(tx, { actorId: userId, action: "auth.logout", entityType: "User", entityId: userId });
    }
  });
}

export async function me(userId: string): Promise<PublicUser> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: userSelect });
  if (!user || !user.isActive) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  return toPublic(user);
}
