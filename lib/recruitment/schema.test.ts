import assert from "node:assert/strict";
import test from "node:test";
import {
  RECRUITMENT_COLUMNS,
  getFieldErrors,
  recruitmentSchema,
  toRecruitmentRow,
} from "./schema.ts";

const basePayload = {
  fullName: "Aarav Sharma",
  usn: "1MV23CS001",
  semester: "3rd",
  branch: "CSE",
  accommodationType: "Hostelite",
  inOtherClubs: "No",
  otherClubs: "",
  offlineRoundAvailability: ["29th"],
  roles: ["Debater"],
} as const;

test("keeps design and video editing as separate roles in the webhook row", () => {
  const application = recruitmentSchema.parse({ ...basePayload, roles: ["Design", "Video Editing"] });
  const row = toRecruitmentRow(application, new Date("2026-12-25T00:00:00Z"));
  assert.equal(row.roles, "Design, Video Editing");
  assert.equal(recruitmentSchema.safeParse({ ...basePayload, roles: ["Unknown"] }).success, false);
});

test("accepts up to two roles and rejects three", () => {
  const oneRole = recruitmentSchema.safeParse({ ...basePayload, roles: ["Debater"] });
  assert.equal(oneRole.success, true);

  const twoRoles = recruitmentSchema.safeParse({ ...basePayload, roles: ["Debater", "Design"] });
  assert.equal(twoRoles.success, true);

  const threeRoles = recruitmentSchema.safeParse({
    ...basePayload,
    roles: ["Debater", "Design", "Techie"],
  });
  assert.equal(threeRoles.success, false);
  if (!threeRoles.success) {
    assert.equal(getFieldErrors(threeRoles.error).roles, "Select up to two roles");
  }
});

test("requires at least one role", () => {
  const missingResult = recruitmentSchema.safeParse({ ...basePayload, roles: undefined });
  assert.equal(missingResult.success, false);
  if (!missingResult.success) {
    assert.equal(getFieldErrors(missingResult.error).roles, "Select at least one role");
  }

  const emptyResult = recruitmentSchema.safeParse({ ...basePayload, roles: [] });
  assert.equal(emptyResult.success, false);
  if (!emptyResult.success) {
    assert.equal(getFieldErrors(emptyResult.error).roles, "Select at least one role");
  }
});

test("accepts valid Yes and No payloads", () => {
  const noResult = recruitmentSchema.safeParse(basePayload);
  assert.equal(noResult.success, true);
  if (noResult.success) {
    assert.equal(noResult.data.inOtherClubs, "No");
    assert.equal(noResult.data.otherClubs, "");
    assert.equal(noResult.data.source, "page");
  }

  const yesResult = recruitmentSchema.safeParse({
    ...basePayload,
    inOtherClubs: "Yes",
    otherClubs: "  IEEE, Robotics Club  ",
    source: "popup",
  });
  assert.equal(yesResult.success, true);
  if (yesResult.success) {
    assert.equal(yesResult.data.inOtherClubs, "Yes");
    assert.equal(yesResult.data.otherClubs, "IEEE, Robotics Club");
    assert.equal(yesResult.data.source, "popup");
  }
});

test("accepts any USN format but rejects blank, overlong and formula values", () => {
  for (const usn of ["1MV23CS001", "1BY24AI1234", "24BTRCS045", "TEMP/2026-17", "7"]) {
    const result = recruitmentSchema.safeParse({ ...basePayload, usn });
    assert.equal(result.success, true, `Expected ${usn} to be accepted`);
  }

  for (const usn of ["", "   ", "A".repeat(51), "=1+1", "@cmd"]) {
    const result = recruitmentSchema.safeParse({ ...basePayload, usn });
    assert.equal(result.success, false, `Expected ${JSON.stringify(usn)} to be rejected`);
  }
});

test("normalises lowercase and surrounding spaces in USN", () => {
  const result = recruitmentSchema.safeParse({
    ...basePayload,
    usn: "  1mv23cs001  ",
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.usn, "1MV23CS001");
  }
});

test("rejects missing or blank otherClubs when inOtherClubs is Yes alongside other field errors", () => {
  const result = recruitmentSchema.safeParse({
    ...basePayload,
    fullName: "A",
    inOtherClubs: "Yes",
    otherClubs: "   ",
  });
  assert.equal(result.success, false);
  if (!result.success) {
    const errors = getFieldErrors(result.error);
    assert.ok(errors.fullName);
    assert.equal(errors.otherClubs, "Tell us which clubs you're part of");
  }

  const omittedResult = recruitmentSchema.safeParse({
    fullName: "A",
    usn: "   ",
    semester: "3rd",
    branch: "CSE",
    accommodationType: "Hostelite",
    inOtherClubs: "Yes",
    offlineRoundAvailability: ["29th"],
  });
  assert.equal(omittedResult.success, false);
  if (!omittedResult.success) {
    const errors = getFieldErrors(omittedResult.error);
    assert.ok(errors.fullName);
    assert.ok(errors.usn);
    assert.equal(errors.otherClubs, "Tell us which clubs you're part of");
  }
});

test("clears otherClubs when inOtherClubs is No even if value would be invalid", () => {
  const result = recruitmentSchema.safeParse({
    ...basePayload,
    inOtherClubs: "No",
    otherClubs: "=x",
  });
  assert.equal(result.success, true);
  if (result.success) {
    assert.equal(result.data.otherClubs, "");
  }
});

test("rejects invalid semester and offlineRoundAvailability", () => {
  const result = recruitmentSchema.safeParse({
    ...basePayload,
    semester: "9th",
    offlineRoundAvailability: ["31st"],
  });
  assert.equal(result.success, false);
  if (!result.success) {
    const errors = getFieldErrors(result.error);
    assert.equal(errors.semester, "Select your semester");
    assert.equal(errors.offlineRoundAvailability, "Select your offline round availability");
  }
});

test("accepts one or both offline round dates, deduplicates, and preserves order", () => {
  for (const dates of [["29th"], ["30th"], ["29th", "30th"]]) {
    const result = recruitmentSchema.safeParse({
      ...basePayload,
      offlineRoundAvailability: dates,
    });
    assert.equal(result.success, true);
    if (result.success) {
      assert.deepEqual(result.data.offlineRoundAvailability, dates);
    }
  }

  const reordered = recruitmentSchema.parse({
    ...basePayload,
    offlineRoundAvailability: ["30th", "29th", "30th"],
  });
  assert.deepEqual(reordered.offlineRoundAvailability, ["29th", "30th"]);

  const reparsed = recruitmentSchema.parse(reordered);
  assert.deepEqual(reparsed, reordered);
});

test("rejects empty, missing, or string offlineRoundAvailability", () => {
  for (const value of [[], undefined, "29th"]) {
    const result = recruitmentSchema.safeParse({
      ...basePayload,
      offlineRoundAvailability: value,
    });
    assert.equal(result.success, false);
    if (!result.success) {
      const errors = getFieldErrors(result.error);
      assert.equal(
        errors.offlineRoundAvailability,
        "Select your offline round availability",
      );
    }
  }
});

test("rejects spreadsheet formula prefixes on fullName, branch, and otherClubs when Yes", () => {
  for (const prefix of ["=", "+", "-", "@"]) {
    const result = recruitmentSchema.safeParse({
      ...basePayload,
      fullName: `${prefix}SUM(A1:A2)`,
      branch: `${prefix}CSE`,
      inOtherClubs: "Yes",
      otherClubs: `${prefix}IEEE`,
    });
    assert.equal(result.success, false);
    if (!result.success) {
      const errors = getFieldErrors(result.error);
      assert.equal(errors.fullName, "Can't start with =, +, - or @");
      assert.equal(errors.branch, "Can't start with =, +, - or @");
      assert.equal(errors.otherClubs, "Can't start with =, +, - or @");
    }
  }
});

test("rejects short fullName", () => {
  const result = recruitmentSchema.safeParse({
    ...basePayload,
    fullName: "A",
  });
  assert.equal(result.success, false);
  if (!result.success) {
    const errors = getFieldErrors(result.error);
    assert.ok(errors.fullName);
  }
});

test("toRecruitmentRow emits keys in exact RECRUITMENT_COLUMNS order", () => {
  const parsed = recruitmentSchema.parse({
    ...basePayload,
    inOtherClubs: "Yes",
    otherClubs: "Quiz Club",
  });
  const submittedAt = new Date("2026-12-23T15:43:36.000Z");
  const row = toRecruitmentRow(parsed, submittedAt);

  assert.deepEqual(Object.keys(row), [...RECRUITMENT_COLUMNS]);
  assert.equal(row.submittedAt, "2026-12-23T15:43:36.000Z");
  assert.equal(row.otherClubs, "Quiz Club");
  assert.equal(row.source, "page");

  const bothRow = toRecruitmentRow(
    recruitmentSchema.parse({
      ...basePayload,
      offlineRoundAvailability: ["29th", "30th"],
    }),
    submittedAt,
  );
  assert.equal(bothRow.offlineRoundAvailability, "29th, 30th");

  const singleRow = toRecruitmentRow(
    recruitmentSchema.parse({
      ...basePayload,
      offlineRoundAvailability: ["30th"],
    }),
    submittedAt,
  );
  assert.equal(singleRow.offlineRoundAvailability, "30th");
});

test("does not throw on null or non-object input", () => {
  for (const input of [null, undefined, "string", 42, []]) {
    assert.doesNotThrow(() => {
      const result = recruitmentSchema.safeParse(input);
      assert.equal(result.success, false);
    });
  }
});
