import assert from "node:assert/strict";
import test from "node:test";
import { recruitmentSchema, toRecruitmentRow } from "../../recruitment/schema.ts";
import { submitApplication } from "./submit-application.ts";

const sampleApplication = recruitmentSchema.parse({
  fullName: "Aarav Sharma",
  usn: "1MV23CS001",
  semester: "3rd",
  branch: "CSE",
  accommodationType: "Hostelite",
  inOtherClubs: "Yes",
  otherClubs: "IEEE",
  offlineRoundAvailability: ["29th"],
  roles: ["Debater"],
  source: "page",
});

const fixedDate = new Date("2026-12-23T15:43:36.000Z");
const expectedRow = toRecruitmentRow(sampleApplication, fixedDate);

test("returns local-mock and logs row when no webhook is configured outside production", async () => {
  const infoLogs: unknown[][] = [];
  const errorLogs: unknown[][] = [];

  const result = await submitApplication(sampleApplication, {
    webhookUrl: "",
    isProduction: false,
    now: () => fixedDate,
    log: {
      info: (...args) => infoLogs.push(args),
      error: (...args) => errorLogs.push(args),
    },
  });

  assert.deepEqual(result, {
    ok: true,
    mode: "local-mock",
    data: expectedRow,
  });
  assert.equal(infoLogs.length, 1);
  assert.equal(errorLogs.length, 0);
  assert.ok(String(infoLogs[0]?.[1]).includes('"fullName": "Aarav Sharma"'));
});

test("returns 503 without logging personal data when no webhook is configured in production", async () => {
  const errorLogs: unknown[][] = [];

  const result = await submitApplication(sampleApplication, {
    webhookUrl: "",
    isProduction: true,
    now: () => fixedDate,
    log: {
      info: () => {},
      error: (...args) => errorLogs.push(args),
    },
  });

  assert.deepEqual(result, {
    ok: false,
    status: 503,
    message: "Applications can't be accepted right now. Please try again later.",
  });
  assert.equal(errorLogs.length, 1);
  const loggedText = errorLogs.flat().map(String).join(" ");
  assert.equal(loggedText.includes("Aarav"), false);
  assert.equal(loggedText.includes("1MV23CS001"), false);
});

test("posts row to webhook with expected method, header, redirect, and body", async () => {
  let capturedUrl = "";
  let capturedInit: RequestInit | undefined;

  const fakeFetch: typeof fetch = async (input, init) => {
    capturedUrl = String(input);
    capturedInit = init;
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };

  const result = await submitApplication(sampleApplication, {
    webhookUrl: "https://script.google.com/macros/s/secret-webhook-id/exec",
    isProduction: true,
    fetchImpl: fakeFetch,
    now: () => fixedDate,
    log: { info: () => {}, error: () => {} },
  });

  assert.deepEqual(result, { ok: true, mode: "webhook" });
  assert.equal(capturedUrl, "https://script.google.com/macros/s/secret-webhook-id/exec");
  assert.equal(capturedInit?.method, "POST");
  assert.deepEqual(capturedInit?.headers, {
    "Content-Type": "text/plain;charset=utf-8",
  });
  assert.equal(capturedInit?.redirect, "follow");
  assert.equal(capturedInit?.body, JSON.stringify(expectedRow));
  assert.ok(capturedInit?.signal instanceof AbortSignal);
});

test("returns 502 when fetch throws without logging personal data or webhook URL", async () => {
  const errorLogs: unknown[][] = [];
  const secretWebhook = "https://script.google.com/macros/s/secret-webhook-id/exec";

  const result = await submitApplication(sampleApplication, {
    webhookUrl: secretWebhook,
    isProduction: true,
    fetchImpl: async () => {
      throw new Error("Network failure");
    },
    now: () => fixedDate,
    log: {
      info: () => {},
      error: (...args) => errorLogs.push(args),
    },
  });

  assert.deepEqual(result, {
    ok: false,
    status: 502,
    message: "We couldn't save your application. Please try again.",
  });
  const loggedText = errorLogs.flat().map(String).join(" ");
  assert.equal(loggedText.includes("Aarav"), false);
  assert.equal(loggedText.includes("1MV23CS001"), false);
  assert.equal(loggedText.includes(secretWebhook), false);
});

test("returns 502 when webhook responds with non-OK HTTP status", async () => {
  const errorLogs: unknown[][] = [];
  const secretWebhook = "https://script.google.com/macros/s/secret-webhook-id/exec";

  const result = await submitApplication(sampleApplication, {
    webhookUrl: secretWebhook,
    isProduction: true,
    fetchImpl: async () =>
      new Response("Server error", {
        status: 500,
        headers: { "content-type": "text/plain" },
      }),
    now: () => fixedDate,
    log: {
      info: () => {},
      error: (...args) => errorLogs.push(args),
    },
  });

  assert.deepEqual(result, {
    ok: false,
    status: 502,
    message: "We couldn't save your application. Please try again.",
  });
  assert.equal(errorLogs.length, 1);
});

test("returns 502 when webhook responds with 200 text/html", async () => {
  const errorLogs: unknown[][] = [];

  const result = await submitApplication(sampleApplication, {
    webhookUrl: "https://script.google.com/macros/s/secret-webhook-id/exec",
    isProduction: true,
    fetchImpl: async () =>
      new Response("<html><body>Exception</body></html>", {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    now: () => fixedDate,
    log: {
      info: () => {},
      error: (...args) => errorLogs.push(args),
    },
  });

  assert.deepEqual(result, {
    ok: false,
    status: 502,
    message: "We couldn't save your application. Please try again.",
  });
  assert.equal(errorLogs.length, 1);
});

test("returns 502 when webhook JSON body indicates failure", async () => {
  const errorPayloads = [
    { success: false },
    { result: "error" },
    { ok: false },
    { error: "Sheet not found" },
    { status: "error" },
  ];

  for (const payload of errorPayloads) {
    const errorLogs: unknown[][] = [];
    const result = await submitApplication(sampleApplication, {
      webhookUrl: "https://script.google.com/macros/s/secret-webhook-id/exec",
      isProduction: true,
      fetchImpl: async () =>
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      now: () => fixedDate,
      log: {
        info: () => {},
        error: (...args) => errorLogs.push(args),
      },
    });

    assert.deepEqual(result, {
      ok: false,
      status: 502,
      message: "We couldn't save your application. Please try again.",
    });
    assert.equal(errorLogs.length, 1);
  }
});

test("returns 503 without calling fetch or logging URL when webhookUrl is malformed in production", async () => {
  const errorLogs: unknown[][] = [];
  let fetchCalled = false;
  const badUrl = "not-a-url";

  const result = await submitApplication(sampleApplication, {
    webhookUrl: badUrl,
    isProduction: true,
    fetchImpl: async () => {
      fetchCalled = true;
      return new Response("ok", { status: 200 });
    },
    now: () => fixedDate,
    log: {
      info: () => {},
      error: (...args) => errorLogs.push(args),
    },
  });

  assert.deepEqual(result, {
    ok: false,
    status: 503,
    message: "Applications can't be accepted right now. Please try again later.",
  });
  assert.equal(fetchCalled, false);
  assert.equal(errorLogs.length, 1);
  assert.equal(errorLogs.flat().map(String).join(" ").includes(badUrl), false);
});

test("returns 503 without calling fetch or logging URL when webhookUrl is non-https in production", async () => {
  const errorLogs: unknown[][] = [];
  let fetchCalled = false;
  const httpUrl = "http://example.com/hook";

  const result = await submitApplication(sampleApplication, {
    webhookUrl: httpUrl,
    isProduction: true,
    fetchImpl: async () => {
      fetchCalled = true;
      return new Response("ok", { status: 200 });
    },
    now: () => fixedDate,
    log: {
      info: () => {},
      error: (...args) => errorLogs.push(args),
    },
  });

  assert.deepEqual(result, {
    ok: false,
    status: 503,
    message: "Applications can't be accepted right now. Please try again later.",
  });
  assert.equal(fetchCalled, false);
  assert.equal(errorLogs.length, 1);
  assert.equal(errorLogs.flat().map(String).join(" ").includes(httpUrl), false);
});

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });

async function submitWith(attempts: Array<() => Response>) {
  const bodies: unknown[] = [];
  const logs: unknown[][] = [];
  const log = (...args: unknown[]) => logs.push(args);
  const result = await submitApplication(sampleApplication, {
    webhookUrl: "https://script.google.com/macros/s/secret-webhook-id/exec",
    isProduction: true,
    retryDelayMs: 0,
    fetchImpl: async (_input, init) => {
      const attempt = attempts[bodies.length];
      bodies.push(init?.body);
      assert.ok(attempt, "Unexpected extra webhook call");
      return attempt();
    },
    log: { info: log, error: log },
  });
  return { result, bodies, logText: logs.flat().map(String).join(" ") };
}

test("retries once with the identical row after a temporary webhook failure", async () => {
  const temporaryFailures: Array<() => Response> = [
    () => {
      throw new TypeError("fetch failed");
    },
    () => new Response("Service unavailable", { status: 503 }),
    () => new Response("<html></html>", { headers: { "content-type": "text/html" } }),
    () => jsonResponse({ success: false }),
  ];

  for (const failure of temporaryFailures) {
    const { result, bodies, logText } = await submitWith([
      failure,
      () => jsonResponse({ success: true }),
    ]);
    assert.deepEqual(result, { ok: true, mode: "webhook" });
    assert.equal(bodies.length, 2);
    assert.equal(bodies[0], bodies[1]);
    assert.equal(/Aarav|1MV23CS001|secret-webhook-id/.test(logText), false);
  }
});

test("does not retry a timed-out request, which may still save the row", async () => {
  const { result, bodies } = await submitWith([
    () => {
      throw new DOMException("The operation timed out", "TimeoutError");
    },
  ]);
  assert.equal(result.ok, false);
  assert.equal(bodies.length, 1);
});
