/**
 * POST /api/applicants
 *
 * Request body: RecruitmentInput JSON validated by `recruitmentSchema`.
 * Response:
 * - 200 `{ success: true, mode: "local-mock", message, data }` when no webhook is configured in non-production
 * - 200 `{ success: true, mode: "webhook", message: "Registration successful" }` when forwarded to Google Sheets
 * - 400 `{ success: false, message: "Invalid JSON body" }` on malformed JSON
 * - 400 `{ success: false, message: "Please check the highlighted fields.", fieldErrors }` on validation failure
 * - 413 `{ success: false, message: "Request body is too large." }` when body exceeds 16 KB
 * - 429 `{ success: false, message }` with `Retry-After` header when rate limited
 * - 502 / 503 `{ success: false, message }` on upstream or configuration failure
 *
 * Forwarded column order (`RECRUITMENT_COLUMNS`):
 * submittedAt, fullName, usn, semester, branch, accommodationType,
 * inOtherClubs, otherClubs, offlineRoundAvailability, source, roles
 *
 * Environment variable: `GOOGLE_SHEETS_WEBHOOK_URL`
 */

import { NextResponse } from "next/server";
import { getFieldErrors, recruitmentSchema } from "@/lib/recruitment/schema";
import { error, ok } from "@/lib/server/http";
import {
  checkRecruitmentRateLimit,
  extractClientIp,
} from "@/lib/server/recruitment/rate-limit";
import { submitApplication } from "@/lib/server/recruitment/submit-application";

const MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request) {
  const rateLimit = await checkRecruitmentRateLimit(extractClientIp(request.headers));
  if (!rateLimit.allowed) {
    const minutes = Math.max(1, Math.ceil(rateLimit.retryAfterSeconds / 60));
    const unit = minutes === 1 ? "minute" : "minutes";
    return NextResponse.json(
      {
        success: false,
        message: `Too many requests from this network. Please try again in ${minutes} ${unit}.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return error("Request body is too large.", 413, { success: false });
    }
  }

  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return error("Invalid JSON body", 400, { success: false });
  }

  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
    return error("Request body is too large.", 413, { success: false });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return error("Invalid JSON body", 400, { success: false });
  }

  const parsed = recruitmentSchema.safeParse(body);
  if (!parsed.success) {
    return error("Please check the highlighted fields.", 400, {
      success: false,
      fieldErrors: getFieldErrors(parsed.error),
    });
  }

  const result = await submitApplication(parsed.data);
  if (!result.ok) {
    return error(result.message, result.status, { success: false });
  }

  if (result.mode === "local-mock") {
    return ok({
      success: true,
      mode: "local-mock",
      message: "Application validated and logged locally. No webhook is configured.",
      data: result.data,
    });
  }

  return ok({
    success: true,
    mode: "webhook",
    message: "Registration successful",
  });
}
