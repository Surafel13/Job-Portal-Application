import { z } from "zod";

const emptyToUndefined = (val: unknown): unknown => {
  if (typeof val !== "string") return val;
  const trimmed = val.trim();
  return trimmed ? trimmed : undefined;
};

const isValidHttpOrRelativePath = (val: string): boolean => {
  if (val.startsWith("/")) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
};

const isValidSocketUrl = (val: string): boolean => {
  try {
    const parsed = new URL(val);
    return ["http:", "https:", "ws:", "wss:"].includes(parsed.protocol);
  } catch {
    return false;
  }
};

const clientEnvSchema = z.object({
  VITE_API_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .default("/api/v1")
      .refine(
        isValidHttpOrRelativePath,
        "VITE_API_URL must start with '/' or be a valid http(s):// URL",
      ),
  ),
  VITE_SOCKET_URL: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .refine(
        isValidSocketUrl,
        "VITE_SOCKET_URL must be a valid http(s):// or ws(s):// URL",
      )
      .optional(),
  ),
});

export type ClientEnv = z.infer<typeof clientEnvSchema>;

export function parseClientEnv(raw: Record<string, unknown>): ClientEnv {
  const result = clientEnvSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
      .join("\n");
    throw new Error(`[env] Invalid frontend environment configuration:\n${details}`);
  }
  return result.data;
}

export const clientEnv = parseClientEnv(
  ((import.meta as unknown as { env?: Record<string, unknown> }).env ?? {}),
);
