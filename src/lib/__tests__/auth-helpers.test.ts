import { describe, expect, it } from "vitest";
import { passwordSchema } from "../password.js";
import { hashToken, generateRefreshToken } from "../tokens.js";
import { serviceCode } from "../code.js";
import { phoneSchema, registerBody } from "../../modules/auth/auth.schemas.js";

describe("passwordSchema", () => {
  it("accepts 8+ characters with a letter and a number", () => {
    expect(passwordSchema.safeParse("Sah@12345").success).toBe(true);
    expect(passwordSchema.safeParse("abcdefg1").success).toBe(true);
  });
  it("rejects short, letter-only and number-only passwords", () => {
    expect(passwordSchema.safeParse("abc1").success).toBe(false);
    expect(passwordSchema.safeParse("abcdefgh").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
  });
});

describe("phoneSchema", () => {
  it.each(["9000000001", "+919000000001", "919000000001", "09000000001", "+91 90000 00001", "90000-00001"])(
    "normalises %s to +919000000001",
    (input) => {
      expect(phoneSchema.parse(input)).toBe("+919000000001");
    },
  );
  it.each(["12345", "5000000001", "+449000000001", "abcdefghij"])("rejects %s", (input) => {
    expect(phoneSchema.safeParse(input).success).toBe(false);
  });
});

describe("registerBody", () => {
  it("lower-cases and trims the email", () => {
    const r = registerBody.parse({ name: " Asha ", email: "  Asha@Example.COM ", phone: "9000000009", password: "Passw0rdd" });
    expect(r.email).toBe("asha@example.com");
    expect(r.name).toBe("Asha");
  });
  it("reports each bad field", () => {
    const r = registerBody.safeParse({ name: "A", email: "nope", phone: "1", password: "x" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(["name", "email", "phone", "password"]));
  });
});

describe("tokens", () => {
  it("generates long unique refresh tokens and hashes them deterministically", () => {
    const a = generateRefreshToken();
    const b = generateRefreshToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(80);
    expect(hashToken(a)).toBe(hashToken(a));
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).not.toBe(a);
  });
});

describe("serviceCode", () => {
  it("pads to six digits", () => {
    expect(serviceCode(123)).toBe("SAH-000123");
    expect(serviceCode(1)).toBe("SAH-000001");
  });
});
