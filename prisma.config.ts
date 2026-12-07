import "dotenv/config";
import { defineConfig } from "prisma/config";

// DATABASE_URL comes from api/.env locally, or from the host's environment variables when deployed.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
