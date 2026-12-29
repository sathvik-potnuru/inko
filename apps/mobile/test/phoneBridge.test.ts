/** The showcase page and its phone understand only a few messages, and nothing else. */
import { expect, it } from "vitest";
import { readFromPhone, readToPhone } from "../src/lib/phoneBridge";

it("lets the showcase open the phone's main pages, start Push 1, open the guide and start over", () => {
  expect(readToPhone({ from: "inko-showcase", action: "open", page: "/progress" })).toEqual({ from: "inko-showcase", action: "open", page: "/progress" });
  expect(readToPhone({ from: "inko-showcase", action: "open", page: "/recap" })).toEqual({ from: "inko-showcase", action: "open", page: "/recap" });
  for (const action of ["workout", "guide", "reset"] as const) expect(readToPhone({ from: "inko-showcase", action })).toEqual({ from: "inko-showcase", action });
});

it("turns the guide's tips on or off, and only with a yes or no", () => {
  expect(readToPhone({ from: "inko-showcase", action: "tips", on: false })).toEqual({ from: "inko-showcase", action: "tips", on: false });
  expect(readToPhone({ from: "inko-showcase", action: "tips", on: "yes" })).toBeNull();
  expect(readToPhone({ from: "inko-showcase", action: "tips" })).toBeNull();
});

it("ignores any other page, action or sender", () => {
  expect(readToPhone({ from: "inko-showcase", action: "open", page: "/account" })).toBeNull();
  expect(readToPhone({ from: "inko-showcase", action: "open", page: "javascript:alert(1)" })).toBeNull();
  expect(readToPhone({ from: "inko-showcase", action: "delete" })).toBeNull();
  expect(readToPhone({ from: "someone", action: "guide" })).toBeNull();
  expect([null, "guide", 3, []].map(readToPhone)).toEqual([null, null, null, null]);
});

it("reads the phone's page, its tips and touches only from the phone", () => {
  expect(readFromPhone({ from: "inko-phone", event: "state", path: "/train", tips: true })).toEqual({ from: "inko-phone", event: "state", path: "/train", tips: true });
  expect(readFromPhone({ from: "inko-phone", event: "touch", path: "/x" })).toEqual({ from: "inko-phone", event: "touch" });
  expect(readFromPhone({ from: "inko-phone", event: "state", path: 4, tips: true })).toBeNull();
  expect(readFromPhone({ from: "inko-phone", event: "state", path: "/" })).toBeNull();
  expect(readFromPhone({ from: "inko-phone", path: "/" })).toBeNull();
  expect(readFromPhone({ from: "inko-showcase", event: "touch" })).toBeNull();
});
