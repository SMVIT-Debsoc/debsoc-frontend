import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { getRedis } from "../cache/redis.ts";

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

export type RateLimitRedisClient = {
  pipeline(): {
    incr(key: string): unknown;
    pexpire(key: string, ttl: number): unknown;
    exec(): Promise<unknown>;
  };
};

export type RecruitmentRateLimiterOptions = {
  getClient?: () => RateLimitRedisClient | null;
  now?: () => number;
  max?: number;
  windowMs?: number;
  maxEntries?: number;
  redisTimeoutMs?: number;
  cooldownMs?: number;
};

type MemoryEntry = {
  count: number;
  expiry: number;
};

const DEFAULT_MAX = 300;
const DEFAULT_WINDOW_MS = 600_000;
const DEFAULT_MAX_ENTRIES = 5000;
const DEFAULT_REDIS_TIMEOUT_MS = 1000;
const DEFAULT_COOLDOWN_MS = 15_000;

export function extractClientIp(
  headers: Headers,
  isVercel = Boolean(process.env.VERCEL),
): string | null {
  const rawHeader = isVercel
    ? headers.get("x-vercel-forwarded-for")
    : headers.get("x-forwarded-for");

  if (!rawHeader) {
    return null;
  }

  const tokens = rawHeader
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (tokens.length === 0) {
    return null;
  }

  const candidate = isVercel ? tokens[0] : tokens[tokens.length - 1];
  return candidate && isIP(candidate) !== 0 ? candidate : null;
}

function hashIp(ip: string): string {
  return createHash("sha256").update(ip).digest("hex").slice(0, 32);
}

function parseIncrCount(results: unknown): number | null {
  if (!Array.isArray(results) || results.length < 2) {
    return null;
  }
  const incrTuple = results[0];
  const pexpireTuple = results[1];
  if (!Array.isArray(incrTuple) || incrTuple.length < 2 || incrTuple[0] !== null) {
    return null;
  }
  if (!Array.isArray(pexpireTuple) || pexpireTuple.length < 1 || pexpireTuple[0] !== null) {
    return null;
  }
  const count = incrTuple[1];
  if (typeof count !== "number" || !Number.isFinite(count) || count < 1) {
    return null;
  }
  return count;
}

export function createRecruitmentRateLimiter(
  options?: RecruitmentRateLimiterOptions,
): (ip: string | null) => Promise<RateLimitResult> {
  const getClient = options?.getClient ?? (() => getRedis());
  const now = options?.now ?? (() => Date.now());
  const max = options?.max ?? DEFAULT_MAX;
  const windowMs = options?.windowMs ?? DEFAULT_WINDOW_MS;
  const maxEntries = options?.maxEntries ?? DEFAULT_MAX_ENTRIES;
  const redisTimeoutMs = options?.redisTimeoutMs ?? DEFAULT_REDIS_TIMEOUT_MS;
  const cooldownMs = options?.cooldownMs ?? DEFAULT_COOLDOWN_MS;

  const memoryStore = new Map<string, MemoryEntry>();
  let skipRedisUntil = 0;

  return async function checkLimit(ip: string | null): Promise<RateLimitResult> {
    if (ip === null) {
      return { allowed: true, retryAfterSeconds: 0 };
    }

    const nowMs = now();
    const bucket = Math.floor(nowMs / windowMs);
    const bucketEndMs = (bucket + 1) * windowMs;
    const remainingMs = bucketEndMs - nowMs;
    const pexpireMs = Math.max(1000, remainingMs);
    const retryAfterSeconds = Math.max(1, Math.ceil(remainingMs / 1000));
    const ipHash = hashIp(ip);
    const redisKey = `recruitment:rl:${ipHash}:${bucket}`;

    if (nowMs >= skipRedisUntil) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const client = getClient();
        if (client) {
          const pipeline = client.pipeline();
          pipeline.incr(redisKey);
          pipeline.pexpire(redisKey, pexpireMs);

          const execPromise = pipeline.exec();
          const timeoutPromise = new Promise<never>((_, reject) => {
            timer = setTimeout(() => {
              reject(new Error("Redis rate limit timeout"));
            }, redisTimeoutMs);
          });

          const results = await Promise.race([execPromise, timeoutPromise]);
          const count = parseIncrCount(results);
          if (count !== null) {
            return {
              allowed: count <= max,
              retryAfterSeconds: count <= max ? 0 : retryAfterSeconds,
            };
          }
          skipRedisUntil = nowMs + cooldownMs;
        }
      } catch {
        skipRedisUntil = nowMs + cooldownMs;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
      }
    }

    const memoryKey = `${ipHash}:${bucket}`;
    const existing = memoryStore.get(memoryKey);
    if (existing && existing.expiry > nowMs) {
      existing.count += 1;
      return {
        allowed: existing.count <= max,
        retryAfterSeconds: existing.count <= max ? 0 : retryAfterSeconds,
      };
    }

    if (memoryStore.size >= maxEntries) {
      for (const [key, entry] of memoryStore.entries()) {
        if (entry.expiry <= nowMs) {
          memoryStore.delete(key);
        }
      }
      if (memoryStore.size >= maxEntries) {
        const oldestKey = memoryStore.keys().next().value;
        if (oldestKey !== undefined) {
          memoryStore.delete(oldestKey);
        }
      }
    }

    const nextEntry: MemoryEntry = { count: 1, expiry: bucketEndMs };
    memoryStore.set(memoryKey, nextEntry);

    return {
      allowed: nextEntry.count <= max,
      retryAfterSeconds: nextEntry.count <= max ? 0 : retryAfterSeconds,
    };
  };
}

export const checkRecruitmentRateLimit = createRecruitmentRateLimiter();
