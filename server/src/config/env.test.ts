import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateEnv } from "./env.js";

const validBaseEnv: NodeJS.ProcessEnv = {
  NODE_ENV: "test",
  PORT: "5000",
  MONGO_HOST: "127.0.0.1",
  MONGO_PORT: "27017",
  MONGO_USER: "jobportal",
  MONGO_PASSWORD: "test-mongo-password-123",
  MONGO_DB: "jobportal",
  REDIS_HOST: "127.0.0.1",
  REDIS_PORT: "6379",
  REDIS_PASSWORD: "test-redis-password-123",
  JWT_ACCESS_SECRET: "a".repeat(32),
  JWT_REFRESH_SECRET: "b".repeat(32),
  CLIENT_URL: "http://localhost:8080",
  GEMINI_API_KEY: "test-gemini-key",
  CLOUDINARY_CLOUD_NAME: "test-cloud",
  CLOUDINARY_API_KEY: "test-key",
  CLOUDINARY_API_SECRET: "test-secret",
};

test("validateEnv derives DATABASE_URL and REDIS_URL from centralized MONGO_* and REDIS_* vars", () => {
  const parsed = validateEnv(validBaseEnv);
  assert.equal(
    parsed.DATABASE_URL,
    "mongodb://jobportal:test-mongo-password-123@127.0.0.1:27017/jobportal?authSource=jobportal",
  );
  assert.equal(
    parsed.REDIS_URL,
    "redis://:test-redis-password-123@127.0.0.1:6379",
  );
  assert.equal(parsed.PORT, 5000);
});

test("validateEnv throws when required database or API secrets are missing", () => {
  const missingDb = { ...validBaseEnv };
  delete missingDb.MONGO_PASSWORD;
  assert.throws(() => validateEnv(missingDb), /DATABASE_URL/);

  const missingGemini = { ...validBaseEnv, GEMINI_API_KEY: "   " };
  assert.throws(() => validateEnv(missingGemini), /GEMINI_API_KEY/);
});

test("validateEnv enforces strong distinct JWT secrets in production", () => {
  assert.throws(
    () =>
      validateEnv({
        ...validBaseEnv,
        NODE_ENV: "production",
        JWT_ACCESS_SECRET: "short-secret-1234",
      }),
    /32 characters/,
  );

  assert.throws(
    () =>
      validateEnv({
        ...validBaseEnv,
        NODE_ENV: "production",
        JWT_REFRESH_SECRET: validBaseEnv.JWT_ACCESS_SECRET,
      }),
    /must differ/,
  );

  assert.throws(
    () =>
      validateEnv({
        ...validBaseEnv,
        NODE_ENV: "production",
        JWT_ACCESS_SECRET: "change-me-access-secret-1234567890",
      }),
    /placeholder/,
  );
});

test("validateEnv validates conditional SMTP fields", () => {
  assert.throws(
    () =>
      validateEnv({
        ...validBaseEnv,
        EMAIL_HOST: "smtp.example.com",
      }),
    /EMAIL_FROM/,
  );

  assert.throws(
    () =>
      validateEnv({
        ...validBaseEnv,
        EMAIL_HOST: "smtp.example.com",
        EMAIL_FROM: "noreply@example.com",
        EMAIL_USER: "smtp-user",
      }),
    /EMAIL_PASSWORD/,
  );
});

test("env module exits non-zero at startup when required variables are missing", () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const serverDir = path.resolve(__dirname, "../..");
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "-e", "import('./src/config/env.ts')"],
    {
      cwd: serverDir,
      env: {
        PATH: process.env.PATH,
        NODE_ENV: "production",
        DATABASE_URL: "invalid-uri",
      },
      encoding: "utf8",
    },
  );

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Invalid or missing environment configuration/);
});
