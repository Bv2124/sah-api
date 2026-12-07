import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/__tests__/**/*.test.ts", "tests/**/*.test.ts"],
    environment: "node",
    // Dummy values so unit tests never read a real .env and never reach a real database.
    env: {
      NODE_ENV: "test",
      DATABASE_URL: "postgresql://test:test@localhost:5432/unit_test_never_used",
      JWT_ACCESS_SECRET: "unit-test-secret-unit-test-secret-unit-test",
      CORS_ORIGINS: "http://localhost:3000",
      RAZORPAY_KEY_ID: "",
      RAZORPAY_KEY_SECRET: "",
    },
  },
});
