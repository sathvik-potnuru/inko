/** The showcase page and its phone understand only a few messages, and nothing else. */
import { expect, it } from "vitest";
import { PLAY_STEPS, readFromPhone, readToPhone } from "../src/lib/phoneBridge";

it("lets the showcase play a step, or leave the phone to the visitor", () => {
  for (const step of PLAY_STEPS) expect(readToPhone({ from: "inko-showcase", action: "play", step })).toEqual({ from: "inko-showcase", action: "play", step });
  expect(readToPhone({ from: "inko-showcase", action: "mine" })).toEqual({ from: "inko-showcase", action: "mine" });
});

it("ignores any other step, action or sender", () => {
  expect(readToPhone({ from: "inko-showcase", action: "play", step: "/account" })).toBeNull();
  expect(readToPhone({ from: "inko-showcase", action: "play" })).toBeNull();
  expect(readToPhone({ from: "inko-showcase", action: "delete" })).toBeNull();
  expect(readToPhone({ from: "someone", action: "mine" })).toBeNull();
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
