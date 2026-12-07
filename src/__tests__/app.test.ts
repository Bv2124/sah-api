import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { signAccessToken, signSocketToken } from "../lib/jwt.js";

// These tests use no database: they cover routing, validation, error shape, CORS and token checks.
const app = createApp();

describe("health and unknown routes", () => {
  it("GET /api/health → { ok: true }", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it("unknown routes return 404 in the standard error shape", async () => {
    const res = await request(app).get("/api/nothing-here");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(typeof res.body.error.message).toBe("string");
  });
});

describe("validation errors", () => {
  it("login with a missing password → 400 VALIDATION_ERROR with fields", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "client@sah.test" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields.password).toBe("This is required.");
  });

  it("register with bad details lists each field", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "A", email: "x", phone: "1", password: "short" });
    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.fields).sort()).toEqual(["email", "name", "password", "phone"]);
  });

  it("malformed JSON → 400 VALIDATION_ERROR, no stack trace", async () => {
    const res = await request(app).post("/api/auth/login").set("content-type", "application/json").send("{not json");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(JSON.stringify(res.body)).not.toMatch(/stack|node_modules|.ts:/);
  });

  it("bodies over 100 kb are refused", async () => {
    const res = await request(app).post("/api/auth/login").send({ email: "a@b.co", password: "x".repeat(150_000) });
    expect(res.status).toBe(400);
  });
});

describe("authentication", () => {
  it("GET /api/auth/me without a token → 401 UNAUTHENTICATED", async () => {
    const res = await request(app).get("/api/auth/me");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("a garbage token → 401", async () => {
    const res = await request(app).get("/api/auth/me").set("Authorization", "Bearer not.a.token");
    expect(res.status).toBe(401);
  });

  it("a socket token is not accepted on REST routes", async () => {
    const res = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${signSocketToken({ id: "u1", role: "CLIENT" })}`);
    expect(res.status).toBe(401);
  });

  it("logout needs a token and a refresh token", async () => {
    expect((await request(app).post("/api/auth/logout").send({})).status).toBe(401);
    const token = signAccessToken({ id: "u1", role: "CLIENT" });
    const res = await request(app).post("/api/auth/logout").set("Authorization", `Bearer ${token}`).send({});
    expect(res.status).toBe(400);
  });
});

describe("security headers and CORS", () => {
  it("sets helmet headers and hides x-powered-by", async () => {
    const res = await request(app).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("allows the configured web origin and not others", async () => {
    const allowed = await request(app).get("/api/health").set("Origin", "http://localhost:3000");
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    const denied = await request(app).get("/api/health").set("Origin", "https://evil.example");
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
