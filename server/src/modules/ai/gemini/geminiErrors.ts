import type { HttpOptions } from "@google/genai";
import { ApiError } from "../../../utils/ApiError.js";
import logger from "../../../utils/logger.js";

/** Initial call plus two retries. The SDK retry layer is disabled so this is the only backoff. */
export const GEMINI_MAX_ATTEMPTS = 3;
const BASE_DELAY_MS = 250;
const MAX_DELAY_MS = 2_000;

export const GEMINI_REQUEST_TIMEOUT_MS = 45_000;

export const geminiHttpOptions: HttpOptions = {
  timeout: GEMINI_REQUEST_TIMEOUT_MS,
  retryOptions: { attempts: 1 },
};

const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504]);
const NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "EAI_AGAIN",
  "ENOTFOUND",
  "EPIPE",
  "ETIMEDOUT",
  "UND_ERR_SOCKET",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
]);

export type GeminiFailureKind =
  | "rate_limit"
  | "unavailable"
  | "timeout"
  | "upstream";

export interface GeminiFailure {
  kind: GeminiFailureKind;
  status?: number;
  retryable: boolean;
  retryAfterMs?: number;
}

const MESSAGES: Record<GeminiFailureKind, { status: number; message: string }> = {
  rate_limit: {
    status: 429,
    message:
      "The AI service is receiving too many requests. Please wait a moment and try again.",
  },
  unavailable: {
    status: 503,
    message: "The AI service is temporarily unavailable. Please try again.",
  },
  timeout: {
    status: 504,
    message: "The AI service took too long to respond. Please try again.",
  },
  upstream: {
    status: 502,
    message: "The AI service is unavailable right now. Please try again.",
  },
};

export function redactSecrets(value: string): string {
  let redacted = value
    .replace(/AIza[0-9A-Za-z\-_]{10,}/g, "[redacted]")
    .replace(/([?&#](?:key|api_key|apiKey|access_token|token)=)[^&\s"'<>]+/gi, "$1[redacted]")
    .replace(/(api[_-]?key["']?\s*[:=]\s*["']?)[^"'\s,}]+/gi, "$1[redacted]");

  const configuredKey = process.env.GEMINI_API_KEY;
  if (configuredKey && configuredKey.length >= 8) {
    redacted = redacted.split(configuredKey).join("[redacted]");
  }
  return redacted;
}

function readStatus(error: unknown): number | undefined {
  if (!error || typeof error !== "object" || !("status" in error)) return undefined;
  const status = (error as { status?: unknown }).status;
  if (typeof status === "number" && status >= 400 && status < 600) return status;
  if (typeof status === "string" && /^\d{3}$/.test(status)) {
    const parsed = Number(status);
    if (parsed >= 400 && parsed < 600) return parsed;
  }
  return undefined;
}

function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "";
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "";
}

function collectCodes(error: unknown): string[] {
  const codes: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth += 1) {
    if ("code" in current && typeof (current as { code?: unknown }).code === "string") {
      codes.push((current as { code: string }).code);
    }
    current = "cause" in current ? (current as { cause?: unknown }).cause : undefined;
  }
  return codes;
}

function retryAfterMs(error: unknown): number | undefined {
  const match = /retryDelay["']?\s*[:=]\s*["']?(\d+(?:\.\d+)?)(ms|s)?/i.exec(errorText(error));
  if (!match) return undefined;
  const value = Number(match[1]);
  if (!Number.isFinite(value) || value < 0) return undefined;
  const ms = match[2] === "ms" ? value : value * 1000;
  return Math.min(MAX_DELAY_MS, Math.round(ms));
}

function isTimeout(error: unknown, callerAborted: boolean): boolean {
  if (callerAborted) return false;
  const status = readStatus(error);
  if (status === 408 || status === 504) return true;
  const name = errorName(error);
  if (
    name === "TimeoutError" ||
    name === "HeadersTimeoutError" ||
    name === "BodyTimeoutError"
  ) {
    return true;
  }
  const codes = collectCodes(error);
  if (
    codes.some((code) =>
      ["ETIMEDOUT", "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_BODY_TIMEOUT", "UND_ERR_CONNECT_TIMEOUT"].includes(code),
    )
  ) {
    return true;
  }
  if (name === "AbortError") return true;
  return /timed out|timeout/i.test(errorText(error));
}

function isNetwork(error: unknown): boolean {
  if (collectCodes(error).some((code) => NETWORK_CODES.has(code))) return true;
  return error instanceof TypeError && /fetch failed|network/i.test(error.message);
}

export function classifyGeminiFailure(
  error: unknown,
  options: { callerAborted?: boolean } = {},
): GeminiFailure {
  if (isTimeout(error, options.callerAborted ?? false)) {
    return { kind: "timeout", status: readStatus(error) ?? 504, retryable: true, retryAfterMs: retryAfterMs(error) };
  }

  const status = readStatus(error);
  if (status === 429) {
    return { kind: "rate_limit", status, retryable: true, retryAfterMs: retryAfterMs(error) };
  }
  if (status === 503 || status === 500 || status === 502 || isNetwork(error)) {
    return { kind: "unavailable", status: status ?? 503, retryable: true, retryAfterMs: retryAfterMs(error) };
  }
  if (status !== undefined && RETRYABLE_STATUSES.has(status)) {
    return { kind: "unavailable", status, retryable: true, retryAfterMs: retryAfterMs(error) };
  }

  return { kind: "upstream", status, retryable: false };
}

export function toGeminiApiError(failure: GeminiFailure): ApiError {
  const mapped = MESSAGES[failure.kind];
  return new ApiError(mapped.status, mapped.message);
}

export function backoffDelayMs(
  attempt: number,
  random: () => number = Math.random,
): number {
  const exponential = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.max(0, attempt - 1));
  const jitter = Math.floor(random() * 100);
  return Math.min(MAX_DELAY_MS, exponential + jitter);
}

export function logGeminiFailure(
  scope: string,
  error: unknown,
  meta: { attempt: number; willRetry: boolean },
): void {
  const failure = classifyGeminiFailure(error);
  const detail = redactSecrets(errorText(error)).replace(/\s+/g, " ").slice(0, 240);
  const summary = `${scope} failed (attempt ${meta.attempt}, status=${failure.status ?? "n/a"}, kind=${failure.kind})${detail ? `: ${detail}` : ""}`;
  if (meta.willRetry) logger.warn(summary);
  else logger.error(summary);
}

export type Sleep = (ms: number, signal?: AbortSignal) => Promise<void>;

export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException("The operation was aborted.", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException("The operation was aborted.", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function retryTransient<T>(
  operation: () => Promise<T>,
  options: {
    signal?: AbortSignal;
    sleep?: Sleep;
    maxAttempts?: number;
    scope?: string;
  } = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? GEMINI_MAX_ATTEMPTS;
  const wait = options.sleep ?? sleep;
  const scope = options.scope ?? "Gemini request";
  let lastFailure: GeminiFailure = { kind: "upstream", retryable: false };

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    if (options.signal?.aborted) {
      throw options.signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
    }
    try {
      return await operation();
    } catch (error) {
      if (options.signal?.aborted) {
        throw options.signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
      }
      if (error instanceof ApiError) throw error;

      lastFailure = classifyGeminiFailure(error);
      const willRetry = lastFailure.retryable && attempt < maxAttempts;
      logGeminiFailure(scope, error, { attempt, willRetry });
      if (!willRetry) throw toGeminiApiError(lastFailure);

      const delay = Math.max(backoffDelayMs(attempt), lastFailure.retryAfterMs ?? 0);
      await wait(Math.min(delay, MAX_DELAY_MS), options.signal);
    }
  }

  throw toGeminiApiError(lastFailure);
}
