import "dotenv/config";
import { z } from "zod";

// Every variable listed in api/.env.example. The app exits with a clear message if one is missing or wrong.
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z
    .string({ error: "DATABASE_URL is missing" })
    .regex(/^postgres(ql)?:\/\//, "DATABASE_URL must start with postgresql://"),
  // Only needed for the API tests (phase W5); deployed servers don't need it.
  TEST_DATABASE_URL: z.string().optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  APP_TIMEZONE: z.string().min(1).default("Asia/Kolkata"),
  JWT_ACCESS_SECRET: z
    .string({ error: "JWT_ACCESS_SECRET is missing" })
    .min(32, "JWT_ACCESS_SECRET must be at least 32 characters (see api/.env.example)"),
  ACCESS_TOKEN_MINUTES: z.coerce.number().int().min(1).default(15),
  SESSION_IDLE_HOURS: z.coerce.number().int().min(1).default(72),
  SESSION_MAX_DAYS: z.coerce.number().int().min(1).default(30),
  CORS_ORIGINS: z.string().default("http://localhost:3000"),
  // Razorpay TEST keys, phase M7. Empty means "payments not set up".
  RAZORPAY_KEY_ID: z.string().default(""),
  RAZORPAY_KEY_SECRET: z.string().default(""),
});

export type Env = Omit<z.infer<typeof schema>, "CORS_ORIGINS"> & { CORS_ORIGINS: string[] };

function loadEnv(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".") || "env"}: ${i.message}`);
    console.error(
      `\nS@H API can't start – fix these environment variables (see api/.env.example):\n${lines.join("\n")}\n`,
    );
    process.exit(1);
  }
  const data = parsed.data;
  return {
    ...data,
    CORS_ORIGINS: data.CORS_ORIGINS.split(",")
      .map((o) => o.trim().replace(/\/$/, ""))
      .filter(Boolean),
  };
}

export const env: Env = loadEnv();
