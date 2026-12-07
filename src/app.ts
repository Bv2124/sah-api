import "./lib/zod.js";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { generalLimiter } from "./middleware/rateLimit.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { metaRoutes } from "./modules/meta/meta.routes.js";

export function createApp() {
  const app = express();

  // Behind one proxy on hosts like Render, so client IPs (rate limits) and https are read correctly.
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(helmet());
  app.use(
    cors({
      // Requests without an Origin (the mobile app, curl, server-to-server) are allowed; browsers must be on the list.
      origin: (origin, callback) => {
        callback(null, !origin || env.CORS_ORIGINS.includes(origin));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "100kb" }));

  const api = express.Router();
  api.use(generalLimiter);
  api.get("/health", (_req, res) => {
    res.json({ ok: true });
  });
  api.use("/meta", metaRoutes);
  api.use("/auth", authRoutes);
  app.use("/api", api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
