import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { idempotent } from "../idempotency.js";

const ACTION_ID = "6f1c1c3e-3c52-4c2f-9a53-0a4e0a9d2b11";

interface Row {
  id: string;
  userId: string;
  endpoint: string;
  responseStatus: number;
  responseBody: unknown;
}

function setup(userId = "u1") {
  const rows = new Map<string, Row>();
  const fakeDb = {
    processedAction: {
      findUnique: async ({ where }: { where: { id: string } }) => rows.get(where.id) ?? null,
      create: async ({ data }: { data: Row }) => {
        rows.set(data.id, data);
        return data;
      },
    },
  };
  let runs = 0;
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    req.user = { id: userId, role: "TECHNICIAN" };
    next();
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a minimal fake is enough for this test
  app.post("/start", idempotent("start", fakeDb as any), (_req, res) => {
    runs += 1;
    res.status(200).json({ ok: true, run: runs });
  });
  app.post("/fail", idempotent("fail", fakeDb as any), (_req, res) => {
    runs += 1;
    res.status(422).json({ error: { code: "TOO_EARLY" } });
  });
  return { app, rows, runs: () => runs };
}

describe("idempotent middleware", () => {
  it("runs the action once and returns the stored result for a repeated clientActionId", async () => {
    const { app, runs } = setup();
    const first = await request(app).post("/start").send({ clientActionId: ACTION_ID });
    const second = await request(app).post("/start").send({ clientActionId: ACTION_ID });
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body).toEqual(first.body);
    expect(runs()).toBe(1);
  });

  it("runs normally when there is no clientActionId", async () => {
    const { app, runs } = setup();
    await request(app).post("/start").send({});
    await request(app).post("/start").send({});
    expect(runs()).toBe(2);
  });

  it("does not store failed attempts, so they can be retried", async () => {
    const { app, runs, rows } = setup();
    await request(app).post("/fail").send({ clientActionId: ACTION_ID });
    await request(app).post("/fail").send({ clientActionId: ACTION_ID });
    expect(rows.size).toBe(0);
    expect(runs()).toBe(2);
  });

  it("rejects an id that is not a uuid", async () => {
    const { app } = setup();
    const res = await request(app).post("/start").send({ clientActionId: "nope" });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });

  it("refuses to replay another user's or another endpoint's action id", async () => {
    const { app, rows } = setup("u1");
    await request(app).post("/start").send({ clientActionId: ACTION_ID });
    rows.set(ACTION_ID, { ...rows.get(ACTION_ID)!, userId: "someone-else" });
    const res = await request(app).post("/start").send({ clientActionId: ACTION_ID });
    expect(res.status).toBeGreaterThanOrEqual(400);
  });
});
