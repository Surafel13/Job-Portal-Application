import { createHash } from "node:crypto";
import { redisClient } from "../config/redis.js";
import logger from "./logger.js";

export const CacheNS = {
  jobs: "jobs",
  categories: "categories",
  skills: "skills",
} as const;
export type CacheNamespace = (typeof CacheNS)[keyof typeof CacheNS];

export const CacheTTL = {
  search: 60,
  jobDetail: 120,
  catalog: 600,
  queryEmbedding: 86_400,
} as const;

export interface CacheClient {
  isReady: boolean;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, options: { EX: number }): Promise<unknown>;
  del(key: string): Promise<unknown>;
  incr(key: string): Promise<number>;
  on?(event: "ready", listener: () => void): unknown;
}

const PREFIX = "jp";
const COMMAND_TIMEOUT_MS = 250;
const BREAKER_COOLDOWN_MS = 5_000;
const DEFAULT_TTL = 60;

let client: CacheClient = redisClient as unknown as CacheClient;
let breakerOpenUntil = 0;
const missedBumps = new Set<string>();
const inflight = new Map<string, Promise<unknown>>();

const attach = (c: CacheClient) =>
  c.on?.("ready", () => {
    breakerOpenUntil = 0;
    for (const ns of [...missedBumps]) {
      missedBumps.delete(ns);
      void bumpVersion(ns);
    }
  });
attach(client);

/** Test seam. */
export const setCacheClient = (next: CacheClient): void => {
  client = next;
  breakerOpenUntil = 0;
  missedBumps.clear();
  inflight.clear();
  attach(next);
};

const withTimeout = <T>(promise: Promise<T>): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Redis command timed out")),
      COMMAND_TIMEOUT_MS,
    );
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });

type Outcome<T> = { ok: true; value: T } | { ok: false };

async function run<T>(op: string, fn: () => Promise<T>): Promise<Outcome<T>> {
  if (!client.isReady || Date.now() < breakerOpenUntil) return { ok: false };
  try {
    return { ok: true, value: await withTimeout(fn()) };
  } catch (error) {
    breakerOpenUntil = Date.now() + BREAKER_COOLDOWN_MS;
    logger.warn(
      `Redis ${op} failed; bypassing cache for ${BREAKER_COOLDOWN_MS / 1000}s: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    return { ok: false };
  }
}

export const getCache = async <T>(key: string): Promise<T | null> => {
  const result = await run("get", () => client.get(key));
  if (!result.ok || result.value === null) return null;
  try {
    return JSON.parse(result.value) as T;
  } catch {
    void deleteCache(key);
    return null;
  }
};

export const setCache = async <T>(
  key: string,
  data: T,
  ttl: number = DEFAULT_TTL,
): Promise<void> => {
  const json = JSON.stringify(data);
  if (json === undefined) return;
  await run("set", () => client.set(key, json, { EX: ttl }));
};

export const deleteCache = async (key: string): Promise<void> => {
  await run("del", () => client.del(key));
};

const versionKey = (ns: string) => `${PREFIX}:ver:${ns}`;

export const getVersion = async (ns: string): Promise<string | null> => {
  const result = await run("get-version", () => client.get(versionKey(ns)));
  return result.ok ? (result.value ?? "0") : null;
};

export const bumpVersion = async (ns: string): Promise<void> => {
  const result = await run("bump-version", () => client.incr(versionKey(ns)));
  if (!result.ok) missedBumps.add(ns);
};

export const invalidate = async (...namespaces: CacheNamespace[]) => {
  await Promise.all(namespaces.map(bumpVersion));
};

export const invalidateJobCache = () => invalidate(CacheNS.jobs);

const stable = (value: unknown): string =>
  JSON.stringify(value, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) =>
            a.localeCompare(b),
          ),
        )
      : v,
  );

export const hashKey = (value: unknown): string =>
  createHash("sha1").update(stable(value)).digest("hex").slice(0, 16);

export type CacheStatus = "HIT" | "MISS" | "BYPASS";

const singleFlight = <T>(key: string, loader: () => Promise<T>): Promise<T> => {
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const promise = loader().finally(() => inflight.delete(key));
  inflight.set(key, promise);
  return promise;
};

const jitter = (ttl: number) => Math.round(ttl * (1 + Math.random() * 0.1));

export async function cached<T>(
  opts: { namespace: CacheNamespace; key: string; ttl: number },
  loader: () => Promise<T>,
): Promise<{ value: T; status: CacheStatus }> {
  const version = await getVersion(opts.namespace);

  if (version === null) {
    const value = await singleFlight(
      `bypass:${opts.namespace}:${opts.key}`,
      loader,
    );
    return { value, status: "BYPASS" };
  }

  const fullKey = `${PREFIX}:${opts.namespace}:v${version}:${opts.key}`;
  const hit = await getCache<T>(fullKey);
  if (hit !== null) return { value: hit, status: "HIT" };

  const value = await singleFlight(fullKey, async () => {
    const fresh = await loader();
    await setCache(fullKey, fresh, jitter(opts.ttl));
    return fresh;
  });
  return { value, status: "MISS" };
}
