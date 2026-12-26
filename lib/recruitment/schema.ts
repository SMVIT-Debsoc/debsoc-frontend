import { z } from "zod";

/**
 * Recruitment application payload contract and Google Sheets row mapping.
 *
 * Request body (POST /api/applicants):
 * ```json
 * {
 *   "fullName": "Aarav Sharma",
 *   "usn": "1MV23CS001",
 *   "semester": "3rd",
 *   "branch": "CSE",
 *   "accommodationType": "Hostelite",
 *   "inOtherClubs": "Yes",
 *   "otherClubs": "IEEE, Robotics Club",
 *   "offlineRoundAvailability": ["29th", "30th"],
 *   "source": "page",
 *   "roles": ["Debater", "Design"]
 * }
 * ```
 *
 * Forwarded row (Google Sheets webhook, flat object in RECRUITMENT_COLUMNS order):
 * ```json
 * {
 *   "submittedAt": "2026-12-23T15:43:36.000Z",
 *   "fullName": "Aarav Sharma",
 *   "usn": "1MV23CS001",
 *   "semester": "3rd",
 *   "branch": "CSE",
 *   "accommodationType": "Hostelite",
 *   "inOtherClubs": "Yes",
 *   "otherClubs": "IEEE, Robotics Club",
 *   "offlineRoundAvailability": "29th, 30th",
 *   "source": "page",
 *   "roles": "Debater, Design"
 * }
 * ```
 *
 * Column order:
 * 1. submittedAt
 * 2. fullName
 * 3. usn
 * 4. semester
 * 5. branch
 * 6. accommodationType
 * 7. inOtherClubs
 * 8. otherClubs
 * 9. offlineRoundAvailability
 * 10. source
 * 11. roles
 *
 * API notes (POST /api/applicants):
 * - Returns 413 when the request body exceeds 16 KB.
 * - Returns 429 with a `Retry-After` header when rate limited.
 * - The backing Google Sheet is append-only: rows sharing a USN are reviewed
 *   by a person and are never overwritten.
 */

export const SEMESTERS = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"] as const;

export const BRANCH_SUGGESTIONS = [
  "CSE",
  "ISE",
  "ECE",
  "EEE",
  "AI&ML",
  "CSE (Data Science)",
  "ME",
  "CV",
  "BT",
  "MBA",
  "MCA",
] as const;

export const ACCOMMODATION_TYPES = ["Hostelite", "Day Scholar"] as const;

export const YES_NO = ["Yes", "No"] as const;

export const RECRUITMENT_ROLES = ["Debater", "Design", "Video Editing", "Techie"] as const;

// The Google Sheets script rejects applications with no role or more than two roles.
export const MAX_RECRUITMENT_ROLES = 2;

export const OFFLINE_ROUND_DATES = ["29th", "30th"] as const;

export const APPLICATION_SOURCES = ["page", "popup"] as const;

export const RECRUITMENT_COLUMNS = [
  "submittedAt",
  "fullName",
  "usn",
  "semester",
  "branch",
  "accommodationType",
  "inOtherClubs",
  "otherClubs",
  "offlineRoundAvailability",
  "source",
  "roles",
] as const;

const OFFLINE_ROUND_AVAILABILITY_MSG = "Select your offline round availability";

const FORMULA_PREFIX_RE = /^[=+\-@]/;

// Spreadsheets evaluate cells starting with =, +, - or @ as formulas.
function hasSafeSpreadsheetPrefix(value: string): boolean {
  return !FORMULA_PREFIX_RE.test(value.trim());
}

function isNonNullObject(payload: { value: unknown }): boolean {
  return typeof payload.value === "object" && payload.value !== null && !Array.isArray(payload.value);
}

export const recruitmentSchema = z
  .object({
    fullName: z
      .string({ error: "Enter your full name" })
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(100, "Full name must be 100 characters or fewer")
      .refine(hasSafeSpreadsheetPrefix, { error: "Can't start with =, +, - or @" }),
    usn: z
      .string({ error: "Enter your USN" })
      .trim()
      .toUpperCase()
      .min(1, "Enter your USN")
      .max(50, "USN must be 50 characters or fewer")
      .refine(hasSafeSpreadsheetPrefix, { error: "Can't start with =, +, - or @" }),
    semester: z.enum(SEMESTERS, { error: "Select your semester" }),
    branch: z
      .string({ error: "Enter your branch" })
      .trim()
      .min(2, "Branch must be at least 2 characters")
      .max(60, "Branch must be 60 characters or fewer")
      .refine(hasSafeSpreadsheetPrefix, { error: "Can't start with =, +, - or @" }),
    accommodationType: z.enum(ACCOMMODATION_TYPES, {
      error: "Select your accommodation type",
    }),
    inOtherClubs: z.enum(YES_NO, {
      error: "Select whether you are in other clubs",
    }),
    otherClubs: z
      .string({ error: "Tell us which clubs you're part of" })
      .trim()
      .optional()
      .default(""),
    offlineRoundAvailability: z
      .array(z.enum(OFFLINE_ROUND_DATES, { error: OFFLINE_ROUND_AVAILABILITY_MSG }), {
        error: OFFLINE_ROUND_AVAILABILITY_MSG,
      })
      .min(1, OFFLINE_ROUND_AVAILABILITY_MSG)
      .transform((dates) => OFFLINE_ROUND_DATES.filter((date) => dates.includes(date))),
    roles: z
      .array(z.enum(RECRUITMENT_ROLES), { error: "Select at least one role" })
      .min(1, "Select at least one role")
      .max(MAX_RECRUITMENT_ROLES, "Select up to two roles"),
    source: z.enum(APPLICATION_SOURCES, { error: "Select a valid source" }).default("page"),
  })
  .refine(
    (data) => {
      if (data.inOtherClubs !== "Yes") return true;
      return typeof data.otherClubs === "string" && data.otherClubs.trim().length > 0;
    },
    {
      error: "Tell us which clubs you're part of",
      path: ["otherClubs"],
      when: isNonNullObject,
    },
  )
  .refine(
    (data) => {
      if (data.inOtherClubs !== "Yes") return true;
      return typeof data.otherClubs !== "string" || data.otherClubs.trim().length <= 300;
    },
    {
      error: "Other clubs must be 300 characters or fewer",
      path: ["otherClubs"],
      when: isNonNullObject,
    },
  )
  .refine(
    (data) => {
      if (data.inOtherClubs !== "Yes") return true;
      return typeof data.otherClubs !== "string" || hasSafeSpreadsheetPrefix(data.otherClubs);
    },
    {
      error: "Can't start with =, +, - or @",
      path: ["otherClubs"],
      when: isNonNullObject,
    },
  )
  .transform((data) => ({
    ...data,
    otherClubs: data.inOtherClubs === "No" ? "" : data.otherClubs,
  }));

export type RecruitmentInput = z.input<typeof recruitmentSchema>;
export type RecruitmentApplication = z.output<typeof recruitmentSchema>;
export type RecruitmentField = Exclude<keyof RecruitmentApplication, "source">;
export type RecruitmentFieldErrors = Partial<Record<RecruitmentField, string>>;
export type RecruitmentColumn = (typeof RECRUITMENT_COLUMNS)[number];
export type RecruitmentRow = Record<RecruitmentColumn, string>;

const RECRUITMENT_FIELD_SET = new Set<string>([
  "fullName",
  "usn",
  "semester",
  "branch",
  "accommodationType",
  "inOtherClubs",
  "otherClubs",
  "offlineRoundAvailability",
  "roles",
]);

export function getFieldErrors(error: z.ZodError): RecruitmentFieldErrors {
  const fieldErrors: RecruitmentFieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === "string" && RECRUITMENT_FIELD_SET.has(key)) {
      const field = key as RecruitmentField;
      if (!fieldErrors[field]) {
        fieldErrors[field] = issue.message;
      }
    }
  }
  return fieldErrors;
}

export function toRecruitmentRow(
  application: RecruitmentApplication,
  submittedAt: Date,
): RecruitmentRow {
  return {
    submittedAt: submittedAt.toISOString(),
    fullName: application.fullName,
    usn: application.usn,
    semester: application.semester,
    branch: application.branch,
    accommodationType: application.accommodationType,
    inOtherClubs: application.inOtherClubs,
    otherClubs: application.inOtherClubs === "No" ? "" : application.otherClubs,
    offlineRoundAvailability: application.offlineRoundAvailability.join(", "),
    source: application.source,
    roles: application.roles.join(", "),
  };
}
