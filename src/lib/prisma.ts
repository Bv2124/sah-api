import { env } from "../config/env.js";
import { createPrisma } from "./prismaFactory.js";

export const prisma = createPrisma(env.DATABASE_URL);
