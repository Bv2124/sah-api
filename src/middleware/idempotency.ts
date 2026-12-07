import type { RequestHandler } from "express";
import { z } from "zod";
import { Prisma } from "../generated/prisma/client.js";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";

const clientActionId = z.string().uuid();

/**
 * For endpoints the mobile outbox may retry (docs/SPEC.md §6). If the body carries a `clientActionId`
 * that was already processed for this user and endpoint, the stored result is returned and the action is not repeated.
 * Only successful (2xx) results are stored, so a failed attempt can be retried later.
 * Use after `auth`.
 */
export function idempotent(endpoint: string, db: Pick<typeof prisma, "processedAction"> = prisma): RequestHandler {
  return async (req, res, next) => {
    const raw = (req.body as { clientActionId?: unknown } | undefined)?.clientActionId;
    if (raw === undefined || raw === null) {
      next();
      return;
    }
    const parsed = clientActionId.safeParse(raw);
    if (!parsed.success || !req.user) {
      next(new AppError("VALIDATION_ERROR", "Please check the highlighted details.", { clientActionId: "Must be a valid id." }));
      return;
    }
    const id = parsed.data;
    const userId = req.user.id;
    try {
      const existing = await db.processedAction.findUnique({ where: { id } });
      if (existing) {
        if (existing.userId !== userId || existing.endpoint !== endpoint) {
          next(new AppError("VALIDATION_ERROR", "That action id was already used.", { clientActionId: "Already used." }));
          return;
        }
        res.status(existing.responseStatus).json(existing.responseBody);
        return;
      }
      const originalJson = res.json.bind(res);
      // Store the result first, then answer, so a quick retry always finds it.
      res.json = (body: unknown) => {
        if (res.statusCode < 200 || res.statusCode >= 300) return originalJson(body);
        db.processedAction
          .create({
            data: {
              id,
              userId,
              endpoint,
              responseStatus: res.statusCode,
              responseBody: (body ?? {}) as Prisma.InputJsonValue,
            },
          })
          .catch((e: unknown) => console.error("Could not store the processed action:", e instanceof Error ? e.message : e))
          .finally(() => originalJson(body));
        return res;
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}
