import { Router } from "express";
import { auth } from "../../middleware/auth.js";
import { loginLimiter, refreshLimiter, registerLimiter } from "../../middleware/rateLimit.js";
import { validate } from "../../middleware/validate.js";
import { asyncHandler } from "../../lib/asyncHandler.js";
import * as controller from "./auth.controller.js";
import { loginBody, logoutBody, refreshBody, registerBody } from "./auth.schemas.js";

export const authRoutes = Router();

authRoutes.post("/register", registerLimiter, validate({ body: registerBody }), asyncHandler(controller.register));
authRoutes.post("/login", loginLimiter, validate({ body: loginBody }), asyncHandler(controller.login));
authRoutes.post("/refresh", refreshLimiter, validate({ body: refreshBody }), asyncHandler(controller.refresh));
authRoutes.post("/logout", auth, validate({ body: logoutBody }), asyncHandler(controller.logout));
authRoutes.get("/me", auth, asyncHandler(controller.me));
