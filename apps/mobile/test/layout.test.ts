import { expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ Platform: { OS: "web" }, useWindowDimensions: () => ({ width: 0 }) }));
const { firstView, hasBottomBar, hasMenu, layoutFor, usesWholeWindow } = await import("../src/lib/layout");

it("keeps one layout in the installed app, and follows the window in a browser", () => {
  expect(layoutFor("android", 1200)).toBe("app");
  expect([390, 767, 768, 1099, 1100].map((w) => layoutFor("web", w))).toEqual(["narrow", "narrow", "medium", "medium", "wide"]);
});

it("gives the website a menu on every page but the sign-in ones, and the app none", () => {
  expect(hasMenu("wide", "/")).toBe(true);
  expect(hasMenu("narrow", "/workout")).toBe(true);
  expect(hasMenu("wide", "/account")).toBe(false);
  expect(hasMenu("app", "/")).toBe(false);
});

it("uses the whole window on the website, except to sign in on a phone", () => {
  expect(usesWholeWindow("wide", "/account")).toBe(true);
  expect(usesWholeWindow("narrow", "/")).toBe(true);
  expect(usesWholeWindow("narrow", "/account")).toBe(false);
  expect(usesWholeWindow("app", "/")).toBe(false);
});

it("shows the bottom icons only in a phone's browser, and not over a page's own buttons", () => {
  expect(["/", "/me", "/exercise/deadlift", "/plan"].every((p) => hasBottomBar("narrow", p))).toBe(true);
  expect(["/workout", "/exercises", "/welcome"].some((p) => hasBottomBar("narrow", p))).toBe(false);
  expect(hasBottomBar("medium", "/") || hasBottomBar("wide", "/") || hasBottomBar("app", "/")).toBe(false);
});

it("shows the phone app on a laptop when someone chose it, and leaves a phone's browser alone", () => {
  expect(layoutFor("web", 1200, true)).toBe("app");
  expect(layoutFor("web", 390, true)).toBe("narrow");
});

it("opens in the view from the link, then the one chosen last", () => {
  expect([firstView("", null), firstView("", "mobile"), firstView("?view=mobile", null), firstView("?view=web", "mobile")]).toEqual([false, true, true, false]);
});
