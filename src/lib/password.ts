import bcrypt from "bcryptjs";
import { z } from "zod";

const COST = 12; // docs/SPEC.md §13

export const hashPassword = (plain: string): Promise<string> => bcrypt.hash(plain, COST);
export const verifyPassword = (plain: string, hash: string): Promise<boolean> =>
  bcrypt.compare(plain, hash);

// A real hash of a random string, compared against when the email is unknown so the response time doesn't reveal it.
export const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", COST);

/** At least 8 characters with a letter and a number. Max 72 because bcrypt ignores the rest. */
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use 72 characters or fewer.")
  .refine((p) => /[A-Za-z]/.test(p), "Include at least one letter.")
  .refine((p) => /\d/.test(p), "Include at least one number.");
