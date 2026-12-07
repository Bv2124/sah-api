import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { AppError } from "../lib/errors.js";
import { zodFields } from "./errorHandler.js";

interface Schemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/** Validates (and replaces) req.body, req.query and req.params with Zod. */
export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    const fields: Record<string, string> = {};
    for (const part of ["params", "query", "body"] as const) {
      const schema = schemas[part];
      if (!schema) continue;
      const result = schema.safeParse(req[part]);
      if (!result.success) {
        Object.assign(fields, zodFields(result.error));
        continue;
      }
      // Express 5 makes req.query a read-only getter, so redefine it on the request.
      Object.defineProperty(req, part, { value: result.data, writable: true, configurable: true });
    }
    if (Object.keys(fields).length > 0) {
      next(new AppError("VALIDATION_ERROR", "Please check the highlighted details.", fields));
      return;
    }
    next();
  };
}
