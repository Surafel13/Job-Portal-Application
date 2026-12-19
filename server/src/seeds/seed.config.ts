import { z } from "zod";

const PLACEHOLDER_PASSWORD_PATTERN = /^(change-me|your_super_secret|placeholder|example|password123|admin123)/i;

const emptyToUndefined = (value: string | undefined): string | undefined => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
};

const passwordField = (name: string) =>
  z
    .string({ error: `${name} environment variable is required.` })
    .min(8, `${name} must be at least 8 characters.`)
    .max(128, `${name} must not exceed 128 characters.`);

const emailField = (name: string) =>
  z
    .email(`${name} must be a valid email address.`)
    .trim()
    .toLowerCase();

const seedEnvSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    SEED_USER_PASSWORD: passwordField("SEED_USER_PASSWORD"),
    SEED_ADMIN_EMAIL: emailField("SEED_ADMIN_EMAIL"),
    SEED_ADMIN_PASSWORD: passwordField("SEED_ADMIN_PASSWORD"),
    SEED_SUPER_ADMIN_EMAIL: emailField("SEED_SUPER_ADMIN_EMAIL").default(
      "superadmin@jobverse.et",
    ),
    SEED_SUPER_ADMIN_PASSWORD: passwordField("SEED_SUPER_ADMIN_PASSWORD").optional(),
    SEED_STRICT_CATEGORIES: z
      .preprocess(
        (v) => (typeof v === "string" ? v.trim().toLowerCase() !== "false" : v),
        z.boolean(),
      )
      .default(true),
  })
  .superRefine((data, ctx) => {
    if (data.SEED_ADMIN_EMAIL === data.SEED_SUPER_ADMIN_EMAIL) {
      ctx.addIssue({
        code: "custom",
        path: ["SEED_SUPER_ADMIN_EMAIL"],
        message: "SEED_SUPER_ADMIN_EMAIL must differ from SEED_ADMIN_EMAIL.",
      });
    }

    if (data.NODE_ENV === "production") {
      const passwordEntries = [
        ["SEED_USER_PASSWORD", data.SEED_USER_PASSWORD],
        ["SEED_ADMIN_PASSWORD", data.SEED_ADMIN_PASSWORD],
        ...(data.SEED_SUPER_ADMIN_PASSWORD
          ? [["SEED_SUPER_ADMIN_PASSWORD", data.SEED_SUPER_ADMIN_PASSWORD] as const]
          : []),
      ] as const;

      for (const [key, value] of passwordEntries) {
        if (PLACEHOLDER_PASSWORD_PATTERN.test(value)) {
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: `${key} must not use a placeholder password in production.`,
          });
        }
      }
    }
  });

export interface SeedCredentials {
  userPassword: string;
  adminEmail: string;
  adminPassword: string;
  superAdminEmail: string;
  superAdminPassword: string;
  strictCategories: boolean;
}

export const getSeedCredentials = (
  rawEnv: NodeJS.ProcessEnv = process.env,
): SeedCredentials => {
  const normalized = {
    NODE_ENV: emptyToUndefined(rawEnv.NODE_ENV),
    SEED_USER_PASSWORD: emptyToUndefined(rawEnv.SEED_USER_PASSWORD),
    SEED_ADMIN_EMAIL: emptyToUndefined(rawEnv.SEED_ADMIN_EMAIL),
    SEED_ADMIN_PASSWORD: emptyToUndefined(rawEnv.SEED_ADMIN_PASSWORD),
    SEED_SUPER_ADMIN_EMAIL: emptyToUndefined(rawEnv.SEED_SUPER_ADMIN_EMAIL),
    SEED_SUPER_ADMIN_PASSWORD: emptyToUndefined(rawEnv.SEED_SUPER_ADMIN_PASSWORD),
    SEED_STRICT_CATEGORIES: emptyToUndefined(rawEnv.SEED_STRICT_CATEGORIES),
  };

  const parsed = seedEnvSchema.parse(normalized);

  return {
    userPassword: parsed.SEED_USER_PASSWORD,
    adminEmail: parsed.SEED_ADMIN_EMAIL,
    adminPassword: parsed.SEED_ADMIN_PASSWORD,
    superAdminEmail: parsed.SEED_SUPER_ADMIN_EMAIL,
    superAdminPassword: parsed.SEED_SUPER_ADMIN_PASSWORD ?? parsed.SEED_ADMIN_PASSWORD,
    strictCategories: parsed.SEED_STRICT_CATEGORIES,
  };
};
