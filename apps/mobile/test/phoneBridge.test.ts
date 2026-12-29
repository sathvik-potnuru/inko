/** The showcase page and its phone understand only a few messages, and nothing else. */
import { expect, it } from "vitest";
import { readFromPhone, readToPhone } from "../src/lib/phoneBridge";

it("lets the showcase open the phone's main pages, start Push 1, open the guide and start over", () => {
  expect(readToPhone({ from: "inko-showcase", action: "open", page: "/progress" })).toEqual({ from: "inko-showcase", action: "open", page: "/progress" });
  for (const action of ["workout", "guide", "reset"] as const) expect(readToPhone({ from: "inko-showcase", action })).toEqual({ from: "inko-showcase", action });
});

it("ignores any other page, action or sender", () => {
  expect(readToPhone({ from: "inko-showcase", action: "open", page: "/account" })).toBeNull();
  expect(readToPhone({ from: "inko-showcase", action: "open", page: "javascript:alert(1)" })).toBeNull();
  expect(readToPhone({ from: "inko-showcase", action: "delete" })).toBeNull();
  expect(readToPhone({ from: "someone", action: "guide" })).toBeNull();
  expect([null, "guide", 3, []].map(readToPhone)).toEqual([null, null, null, null]);
});

it("reads the phone's page only from the phone", () => {
  expect(readFromPhone({ from: "inko-phone", path: "/train" })).toEqual({ from: "inko-phone", path: "/train" });
  expect(readFromPhone({ from: "inko-phone", path: 4 })).toBeNull();
  expect(readFromPhone({ from: "inko-showcase", path: "/" })).toBeNull();
});
