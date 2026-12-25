import {
  toRecruitmentRow,
  type RecruitmentApplication,
  type RecruitmentRow,
} from "../../recruitment/schema.ts";

export type SubmitApplicationDeps = {
  webhookUrl?: string;
  isProduction?: boolean;
  fetchImpl?: typeof fetch;
  now?: () => Date;
  retryDelayMs?: number;
  log?: {
    info: (...args: unknown[]) => void;
    error: (...args: unknown[]) => void;
  };
};

export type SubmitApplicationResult =
  | { ok: true; mode: "local-mock"; data: RecruitmentRow }
  | { ok: true; mode: "webhook" }
  | { ok: false; status: 502 | 503; message: string };

const WEBHOOK_FAILURE_MESSAGE = "We couldn't save your application. Please try again.";
const WEBHOOK_DEADLINE_MS = 25_000;
const TIMEOUT_FAILURE = "Webhook request timed out";
const MISSING_WEBHOOK_PROD_MESSAGE =
  "Applications can't be accepted right now. Please try again later.";

export async function submitApplication(
  application: RecruitmentApplication,
  deps?: SubmitApplicationDeps,
): Promise<SubmitApplicationResult> {
  const webhookUrl = (deps?.webhookUrl ?? process.env.GOOGLE_SHEETS_WEBHOOK_URL)?.trim() || "";
  const isProduction = deps?.isProduction ?? process.env.NODE_ENV === "production";
  const fetchImpl = deps?.fetchImpl ?? fetch;
  const now = deps?.now ?? (() => new Date());
  const log = deps?.log ?? console;

  const row = toRecruitmentRow(application, now());

  if (!webhookUrl) {
    if (!isProduction) {
      log.info("[recruitment] Local mock application:", JSON.stringify(row, null, 2));
      return { ok: true, mode: "local-mock", data: row };
    }

    log.error("[recruitment] GOOGLE_SHEETS_WEBHOOK_URL is not configured in production.");
    return {
      ok: false,
      status: 503,
      message: MISSING_WEBHOOK_PROD_MESSAGE,
    };
  }

  if (isProduction) {
    let parsedUrl: URL | null = null;
    try {
      parsedUrl = new URL(webhookUrl);
    } catch {
      parsedUrl = null;
    }
    if (!parsedUrl || parsedUrl.protocol !== "https:") {
      log.error("[recruitment] GOOGLE_SHEETS_WEBHOOK_URL is invalid or non-https in production.");
      return {
        ok: false,
        status: 503,
        message: MISSING_WEBHOOK_PROD_MESSAGE,
      };
    }
  }

  // One deadline for both attempts, shorter than the form's 30 second limit.
  const signal = AbortSignal.timeout(WEBHOOK_DEADLINE_MS);
  const body = JSON.stringify(row);

  let failure = await postRow(fetchImpl, webhookUrl, body, signal);
  // A timed-out request may still save the row, so it is not sent again.
  if (failure && failure !== TIMEOUT_FAILURE) {
    log.info(`[recruitment] ${failure}. Retrying once.`);
    await new Promise((resolve) => setTimeout(resolve, deps?.retryDelayMs ?? 1000));
    failure = await postRow(fetchImpl, webhookUrl, body, signal);
  }

  if (failure) {
    log.error(`[recruitment] ${failure}`);
    return { ok: false, status: 502, message: WEBHOOK_FAILURE_MESSAGE };
  }

  return { ok: true, mode: "webhook" };
}

/** Sends the row once. Returns why it failed, or null when it was accepted. */
async function postRow(
  fetchImpl: typeof fetch,
  webhookUrl: string,
  body: string,
  signal: AbortSignal,
): Promise<string | null> {
  let response: Response;
  let responseText: string;
  try {
    // Apps Script: avoids preflight, answers through a redirect; see commit 1fd7820.
    response = await fetchImpl(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "text/plain;charset=utf-8",
      },
      body,
      redirect: "follow",
      signal,
    });
    // Read inside the try: the timeout also covers the body.
    responseText = await response.text();
  } catch (err) {
    const reason = err instanceof Error ? err.name : "UnknownError";
    return reason === "TimeoutError" ? TIMEOUT_FAILURE : `Webhook request failed: ${reason}`;
  }

  if (!response.ok) {
    return `Webhook returned HTTP ${response.status}`;
  }

  const contentType = (response.headers.get("content-type") ?? "").toLowerCase();
  if (contentType.includes("text/html")) {
    return "Webhook returned text/html instead of JSON";
  }

  if (responseText.trim().length > 0) {
    try {
      const parsed = JSON.parse(responseText) as Record<string, unknown>;
      if (
        parsed &&
        typeof parsed === "object" &&
        (parsed.success === false ||
          parsed.ok === false ||
          Boolean(parsed.error) ||
          parsed.result === "error" || parsed.status === "error")
      ) {
        return "Webhook reported application error in JSON body";
      }
    } catch {
      // Non-JSON 2xx non-HTML responses are treated as accepted.
    }
  }

  return null;
}
