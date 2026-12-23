import assert from "node:assert/strict";
import test from "node:test";
import { isRecruitmentPopupHidden } from "./config.ts";

test("hides recruitment popup on null and restricted route segments", () => {
  const hiddenPaths: Array<string | null> = [
    null,
    "/recruit",
    "/recruit/apply",
    "/dashboard",
    "/dashboard/sessions",
    "/digest",
    "/digest/123",
    "/login",
    "/signup",
    "/unverified",
  ];

  for (const path of hiddenPaths) {
    assert.equal(isRecruitmentPopupHidden(path), true, `Expected ${String(path)} to be hidden`);
  }
});

test("shows recruitment popup on public routes including /recruitment-news", () => {
  const visiblePaths = [
    "/",
    "/recruitment-news",
    "/about",
    "/events",
    "/debates/123",
  ];

  for (const path of visiblePaths) {
    assert.equal(isRecruitmentPopupHidden(path), false, `Expected ${path} to be visible`);
  }
});
