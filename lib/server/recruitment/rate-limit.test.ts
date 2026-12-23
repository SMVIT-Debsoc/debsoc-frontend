import assert from "node:assert/strict";
import test from "node:test";
import {
  createRecruitmentRateLimiter,
  extractClientIp,
  type RateLimitRedisClient,
} from "./rate-limit.ts";

test("extractClientIp handles Vercel, non-Vercel, x-real-ip, and invalid IPs", () => {
  const vercelHeaders = new Headers({
    "x-vercel-forwarded-for": "203.0.113.10, 198.51.100.2",
    "x-forwarded-for": "192.0.2.1",
    "x-real-ip": "192.0.2.99",
  });
  assert.equal(extractClientIp(vercelHeaders, true), "203.0.113.10");

  const nonVercelHeaders = new Headers({
    "x-forwarded-for": "192.0.2.1, 198.51.100.5",
    "x-real-ip": "192.0.2.99",
  });
  assert.equal(extractClientIp(nonVercelHeaders, false), "198.51.100.5");

  const realIpOnly = new Headers({
    "x-real-ip": "192.0.2.99",
  });
  assert.equal(extractClientIp(realIpOnly, false), null);
  assert.equal(extractClientIp(realIpOnly, true), null);

  const invalidHeaders = new Headers({
    "x-forwarded-for": "not-an-ip",
  });
  assert.equal(extractClientIp(invalidHeaders, false), null);
});

test("allows null IP without touching Redis", async () => {
  let called = false;
  const check = createRecruitmentRateLimiter({
    getClient: () => {
      called = true;
      return null;
    },
  });

  const result = await check(null);
  assert.deepEqual(result, { allowed: true, retryAfterSeconds: 0 });
  assert.equal(called, false);
});

test("allows up to max requests and blocks the next with retryAfterSeconds", async () => {
  const nowMs = 1_200_000;
  const check = createRecruitmentRateLimiter({
    getClient: () => null,
    now: () => nowMs,
    max: 300,
    windowMs: 600_000,
  });

  for (let i = 0; i < 300; i += 1) {
    const res = await check("203.0.113.1");
    assert.equal(res.allowed, true);
  }

  const blocked = await check("203.0.113.1");
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 600);
});

test("request late in a window does not extend it and count resets in next bucket", async () => {
  let nowMs = 599_500;
  const check = createRecruitmentRateLimiter({
    getClient: () => null,
    now: () => nowMs,
    max: 2,
    windowMs: 600_000,
  });

  assert.equal((await check("203.0.113.2")).allowed, true);
  assert.equal((await check("203.0.113.2")).allowed, true);
  const blocked = await check("203.0.113.2");
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 1);

  nowMs = 600_000;
  const nextBucket = await check("203.0.113.2");
  assert.equal(nextBucket.allowed, true);
  assert.equal(nextBucket.retryAfterSeconds, 0);
});

test("Redis pipeline uses fixed-bucket key and pexpire equals time left (at least 1000 ms)", async () => {
  let nowMs = 600_000 + 123_456;
  const recorded: Array<{ op: string; key: string; ttl?: number }> = [];

  const fakeClient: RateLimitRedisClient = {
    pipeline() {
      return {
        incr(key: string) {
          recorded.push({ op: "incr", key });
        },
        pexpire(key: string, ttl: number) {
          recorded.push({ op: "pexpire", key, ttl });
        },
        async exec() {
          return [
            [null, 1],
            [null, 1],
          ];
        },
      };
    },
  };

  const check = createRecruitmentRateLimiter({
    getClient: () => fakeClient,
    now: () => nowMs,
    windowMs: 600_000,
  });

  const res = await check("203.0.113.3");
  assert.deepEqual(res, { allowed: true, retryAfterSeconds: 0 });
  assert.equal(recorded.length, 2);
  assert.match(recorded[0]!.key, /^recruitment:rl:[0-9a-f]{32}:1$/);
  assert.equal(recorded[1]!.ttl, 600_000 - 123_456);

  nowMs = 1_199_800;
  recorded.length = 0;
  await check("203.0.113.3");
  assert.equal(recorded[1]!.ttl, 1000);
});

test("a bad Redis reply triggers cooldown and Map fallback", async () => {
  let nowMs = 1_000_000;
  let clientCalls = 0;

  const badClient: RateLimitRedisClient = {
    pipeline() {
      return {
        incr() {},
        pexpire() {},
        async exec() {
          return [[new Error("boom"), null]];
        },
      };
    },
  };

  const check = createRecruitmentRateLimiter({
    getClient: () => {
      clientCalls += 1;
      return badClient;
    },
    now: () => nowMs,
    max: 3,
    cooldownMs: 15_000,
  });

  assert.equal((await check("203.0.113.4")).allowed, true);
  assert.equal(clientCalls, 1);

  nowMs += 5_000;
  assert.equal((await check("203.0.113.4")).allowed, true);
  assert.equal(clientCalls, 1);

  nowMs += 10_000;
  assert.equal((await check("203.0.113.4")).allowed, true);
  assert.equal(clientCalls, 2);

  // The fallback kept counting across the cooldown, so the limit still applies.
  assert.equal((await check("203.0.113.4")).allowed, false);
});

test("a hanging Redis times out, then the Map fallback answers without retrying it", async () => {
  let clientCalls = 0;
  const check = createRecruitmentRateLimiter({
    getClient: () => {
      clientCalls += 1;
      return {
        pipeline: () => ({
          incr() {},
          pexpire() {},
          exec: () => new Promise<unknown>(() => {}),
        }),
      };
    },
    now: () => 1_000_000,
    max: 1,
    redisTimeoutMs: 10,
  });

  assert.equal((await check("203.0.113.5")).allowed, true);
  assert.equal((await check("203.0.113.5")).allowed, false);
  assert.equal(clientCalls, 1);
});

test("Map fallback prunes expired entries before evicting oldest key when full", async () => {
  let nowMs = 0;
  const check = createRecruitmentRateLimiter({
    getClient: () => null,
    now: () => nowMs,
    max: 1,
    windowMs: 600_000,
    maxEntries: 2,
  });

  assert.equal((await check("203.0.113.10")).allowed, true);
  assert.equal((await check("203.0.113.11")).allowed, true);
  // Map is now full (2 entries). Adding a 3rd in the same bucket evicts oldest (.10).
  assert.equal((await check("203.0.113.12")).allowed, true);
  // .10 was evicted, so its count starts fresh at 1 (allowed).
  assert.equal((await check("203.0.113.10")).allowed, true);

  // Advance past bucket expiry; .11 and .12 are expired and pruned on next insert.
  nowMs = 600_000;
  assert.equal((await check("203.0.113.13")).allowed, true);
});
