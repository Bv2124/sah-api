import type { Request, Response } from "express";
import { currentUser } from "../../middleware/auth.js";
import type { LoginBody, RegisterBody } from "./auth.schemas.js";
import * as service from "./auth.service.js";

const agent = (req: Request) => req.header("user-agent") ?? undefined;

export async function register(req: Request, res: Response) {
  res.status(201).json(await service.register(req.body as RegisterBody, agent(req)));
}

export async function login(req: Request, res: Response) {
  res.json(await service.login(req.body as LoginBody, agent(req)));
}

export async function refresh(req: Request, res: Response) {
  res.json(await service.refresh((req.body as { refreshToken: string }).refreshToken, agent(req)));
}

export async function logout(req: Request, res: Response) {
  await service.logout(currentUser(req).id, (req.body as { refreshToken: string }).refreshToken);
  res.json({ ok: true });
}

export async function me(req: Request, res: Response) {
  res.json({ user: await service.me(currentUser(req).id) });
}
