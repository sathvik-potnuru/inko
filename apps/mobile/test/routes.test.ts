import { readdirSync } from "node:fs";
import { expect, it } from "vitest";
import { BEFORE_PAGES, INSIDE_PAGES, isIn, needsAccountPage, OPEN_PAGES } from "../src/lib/routes";

it("has every page in exactly one list, so a new page can't be left unprotected", () => {
  const files = readdirSync(new URL("../src/app", import.meta.url), { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => file.endsWith(".tsx") && !file.endsWith("_layout.tsx"))
    // The pages in (tabs) share one guard.
    .map((file) => (file.startsWith("(tabs)/") ? "(tabs)" : file.replace(/\.tsx$/, "")));
  expect([...BEFORE_PAGES, ...INSIDE_PAGES, ...OPEN_PAGES].sort()).toEqual([...new Set(files)].sort());
});

it("counts someone as in once they have a name, with or without an account", () => {
  expect(isIn({ name: "" })).toBe(false);
  expect(isIn({ name: "Asha" })).toBe(true);
});

it("shows the sign-in page to guests, and to an account only to sign in again", () => {
  expect(needsAccountPage(null, "create")).toBe(true);
  expect(needsAccountPage(null, undefined)).toBe(true);
  expect(needsAccountPage("a@b.co", "create")).toBe(false);
  expect(needsAccountPage("a@b.co", undefined)).toBe(false);
  expect(needsAccountPage("a@b.co", "again")).toBe(true);
});
