import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/errors.js";

export function zodFields(error: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "body";
    if (!(key in fields)) fields[key] = issue.message;
  }
  return fields;
}

function send(
  res: Parameters<ErrorRequestHandler>[2],
  status: number,
  code: string,
  message: string,
  fields?: Record<string, string>,
  extra?: Record<string, unknown>,
) {
  res.status(status).json({ error: { code, message, ...(fields ? { fields } : {}), ...(extra ?? {}) } });
}

export const notFoundHandler: RequestHandler = (_req, res) => {
  send(res, 404, "NOT_FOUND", "We couldn't find that.");
};

// Express needs all four arguments to treat this as an error handler.
export const errorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof AppError) {
    send(res, err.status, err.code, err.message, err.fields, err.extra);
    return;
  }
  if (err instanceof ZodError) {
    send(res, 400, "VALIDATION_ERROR", "Please check the highlighted details.", zodFields(err));
    return;
  }
  const status = (err as { status?: number; type?: string }).status;
  const type = (err as { type?: string }).type;
  if (type === "entity.parse.failed") {
    send(res, 400, "VALIDATION_ERROR", "That request wasn't valid JSON.");
    return;
  }
  if (type === "entity.too.large" || status === 413) {
    send(res, 400, "VALIDATION_ERROR", "That request is too large.");
    return;
  }
  // Log on the server only – never send details or stack traces to the caller, and never log request bodies.
  console.error("Unhandled error:", err instanceof Error ? `${err.name}: ${err.message}\n${err.stack ?? ""}` : err);
  send(res, 500, "INTERNAL_ERROR", "Something went wrong on our side. Please try again.");
};
