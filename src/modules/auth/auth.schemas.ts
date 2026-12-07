import { z } from "zod";
import { passwordSchema } from "../../lib/password.js";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid email address."));

/** Accepts 10-digit Indian mobile numbers, optionally with +91 / 91 / 0, and stores "+91XXXXXXXXXX". */
export const phoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ""))
  .transform((value) => {
    const match = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(value);
    return match ? `+91${match[1]}` : null;
  })
  .refine((v): v is string => v !== null, "Enter a 10-digit mobile number.");

export const registerBody = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
});

export const loginBody = z.object({
  email: emailSchema,
  // Not checked against the password rules, so old or demo passwords still work.
  password: z.string().min(1, "Enter your password.").max(200),
});

export const refreshBody = z.object({
  refreshToken: z.string().min(20, "Missing refresh token.").max(300),
});

export const logoutBody = refreshBody;

export type RegisterBody = z.infer<typeof registerBody>;
export type LoginBody = z.infer<typeof loginBody>;
