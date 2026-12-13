import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootEnvPath = path.resolve(__dirname, "../../../.env");

if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}

const PLACEHOLDER_PATTERN = /^(change-me|your_super_secret|placeholder|example)/i;

const emptyToUndefined = (val: string | undefined): string | undefined => {
  const trimmed = val?.trim();
  return trimmed ? trimmed : undefined;
};

const optionalNonEmptyString = z.preprocess(
  (v) => (typeof v === "string" ? emptyToUndefined(v) : v),
  z.string().optional(),
);

const buildDatabaseUrl = (raw: NodeJS.ProcessEnv): string | undefined => {
  const explicit = emptyToUndefined(raw.DATABASE_URL);
  if (explicit) return explicit;

  const user = emptyToUndefined(raw.MONGO_USER);
  const password = emptyToUndefined(raw.MONGO_PASSWORD);
  const db = emptyToUndefined(raw.MONGO_DB);
  if (!user || !password || !db) return undefined;

  const host = emptyToUndefined(raw.MONGO_HOST) ?? "127.0.0.1";
  const port = emptyToUndefined(raw.MONGO_PORT) ?? "27017";
  return `mongodb://${encodeURIComponent(user)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(db)}?authSource=${encodeURIComponent(db)}`;
};

const buildRedisUrl = (raw: NodeJS.ProcessEnv): string | undefined => {
  const explicit = emptyToUndefined(raw.REDIS_URL);
  if (explicit) return explicit;

  const password = emptyToUndefined(raw.REDIS_PASSWORD);
  if (!password) return undefined;

  const host = emptyToUndefined(raw.REDIS_HOST) ?? "127.0.0.1";
  const port = emptyToUndefined(raw.REDIS_PORT) ?? "6379";
  return `redis://:${encodeURIComponent(password)}@${host}:${port}`;
};

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    DATABASE_URL: z
      .string({ error: "DATABASE_URL (or MONGO_USER, MONGO_PASSWORD, MONGO_DB) is required" })
      .min(1)
      .refine(
        (val) => val.startsWith("mongodb://") || val.startsWith("mongodb+srv://"),
        "DATABASE_URL must be a valid MongoDB URI (mongodb:// or mongodb+srv://)",
      ),
    MONGO_MAX_POOL_SIZE: z.coerce.number().int().min(1).max(200).default(20),
    MONGO_MIN_POOL_SIZE: z.coerce.number().int().min(0).max(50).default(2),
    REDIS_URL: z
      .string({ error: "REDIS_URL (or REDIS_PASSWORD) is required" })
      .min(1)
      .refine(
        (val) => val.startsWith("redis://") || val.startsWith("rediss://"),
        "REDIS_URL must be a valid Redis URI (redis:// or rediss://)",
      ),
    JWT_ACCESS_SECRET: z.string().trim().min(16, "JWT_ACCESS_SECRET must be at least 16 characters"),
    JWT_REFRESH_SECRET: z.string().trim().min(16, "JWT_REFRESH_SECRET must be at least 16 characters"),
    JWT_ACCESS_EXPIRES_IN: z.string().trim().min(1).default("15m"),
    JWT_REFRESH_EXPIRES_IN: z.string().trim().min(1).default("7d"),
    CLIENT_URL: z.string().url("CLIENT_URL must be a valid URL"),
    GEMINI_API_KEY: z.string().trim().min(1, "GEMINI_API_KEY is required"),
    // Optional override. Blank or missing values use the default model.
    GEMINI_MODEL: optionalNonEmptyString,
    CLOUDINARY_CLOUD_NAME: z.string().trim().min(1, "CLOUDINARY_CLOUD_NAME is required"),
    CLOUDINARY_API_KEY: z.string().trim().min(1, "CLOUDINARY_API_KEY is required"),
    CLOUDINARY_API_SECRET: z.string().trim().min(1, "CLOUDINARY_API_SECRET is required"),
    EMAIL_HOST: optionalNonEmptyString,
    EMAIL_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    EMAIL_USER: optionalNonEmptyString,
    EMAIL_PASSWORD: optionalNonEmptyString,
    EMAIL_FROM: optionalNonEmptyString,
  })
  .superRefine((data, ctx) => {
    if (data.MONGO_MIN_POOL_SIZE > data.MONGO_MAX_POOL_SIZE) {
      ctx.addIssue({
        code: "custom",
        path: ["MONGO_MIN_POOL_SIZE"],
        message: "MONGO_MIN_POOL_SIZE cannot exceed MONGO_MAX_POOL_SIZE",
      });
    }

    if (data.NODE_ENV === "production") {
      if (data.JWT_ACCESS_SECRET.length < 32) {
        ctx.addIssue({
          code: "custom",
          path: ["JWT_ACCESS_SECRET"],
          message: "JWT_ACCESS_SECRET must be at least 32 characters in production",
        });
      }
      if (data.JWT_REFRESH_SECRET.length < 32) {
        ctx.addIssue({
          code: "custom",
          path: ["JWT_REFRESH_SECRET"],
          message: "JWT_REFRESH_SECRET must be at least 32 characters in production",
        });
      }
      if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
        ctx.addIssue({
          code: "custom",
          path: ["JWT_REFRESH_SECRET"],
          message: "JWT_REFRESH_SECRET must differ from JWT_ACCESS_SECRET in production",
        });
      }
      for (const key of ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET"] as const) {
        if (PLACEHOLDER_PATTERN.test(data[key])) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} must not use a placeholder secret in production`,
          });
        }
      }
    }

    if (data.EMAIL_HOST && !data.EMAIL_FROM) {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_FROM"],
        message: "EMAIL_FROM is required when EMAIL_HOST is configured",
      });
    }
    if (data.EMAIL_USER && !data.EMAIL_PASSWORD) {
      ctx.addIssue({
        code: "custom",
        path: ["EMAIL_PASSWORD"],
        message: "EMAIL_PASSWORD is required when EMAIL_USER is configured",
      });
    }
  });

export type EnvConfig = z.infer<typeof envSchema>;

export const validateEnv = (raw: NodeJS.ProcessEnv = process.env): EnvConfig => {
  const normalized: NodeJS.ProcessEnv = {
    ...raw,
    DATABASE_URL: buildDatabaseUrl(raw),
    REDIS_URL: buildRedisUrl(raw),
  };

  return envSchema.parse(normalized);
};

let parsedEnv: EnvConfig;
try {
  parsedEnv = validateEnv(process.env);
} catch (error) {
  if (error instanceof z.ZodError) {
    const details = error.issues
      .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n");
    console.error(`[env] Invalid or missing environment configuration:\n${details}`);
  } else {
    console.error("[env] Failed to load environment configuration:", error);
  }
  process.exit(1);
}

export default parsedEnv;
