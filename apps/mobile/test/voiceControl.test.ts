import type { Control } from "@inko/shared";
import { expect, it, vi } from "vitest";
import { applyControl, type ControlTools } from "../src/lib/voiceControl";
import { VOICE_TEXT } from "../src/lib/voiceText";

const NOW = 1_000_000;
/** @param left seconds of rest left, or null when nobody is resting */
function run(control: Extract<Control, { type: "rest" | "go" }>, left: number | null, shown: string | null = null) {
  const tools = {
    rest: left === null ? null : { endsAt: NOW + left * 1000, totalSeconds: 90 },
    usualSeconds: 90,
    now: NOW,
    go: vi.fn(() => shown),
    startRest: vi.fn(),
    adjustRest: vi.fn(),
    stopRest: vi.fn(),
  } satisfies ControlTools;
  return { ...applyControl(control, tools, VOICE_TEXT.en), tools };
}

it("skips the rest", () => {
  const { ok, tools } = run({ type: "rest", do: "skip" }, 40);
  expect(ok).toBe(true);
  expect(tools.stopRest).toHaveBeenCalledOnce();
});

it("makes the rest longer or shorter, and says what is left", () => {
  const longer = run({ type: "rest", do: "change", seconds: 30 }, 40);
  expect(longer.tools.adjustRest).toHaveBeenCalledWith(30);
  expect(longer.message).toContain("70 seconds");
  const shorter = run({ type: "rest", do: "change", seconds: -15 }, 40);
  expect(shorter.tools.adjustRest).toHaveBeenCalledWith(-15);
  expect(shorter.message).toContain("25 seconds");
});

it("ends the rest when nothing would be left", () => {
  const { tools } = run({ type: "rest", do: "change", seconds: -60 }, 40);
  expect(tools.stopRest).toHaveBeenCalledOnce();
  expect(tools.adjustRest).not.toHaveBeenCalled();
});

it.each([null, -1])("says so when no rest is running (%s)", (left) => {
  const { ok, message, tools } = run({ type: "rest", do: "change", seconds: 30 }, left);
  expect([ok, message]).toEqual([false, VOICE_TEXT.en.noRest]);
  expect(tools.adjustRest).not.toHaveBeenCalled();
});

it("starts a rest, using the exercise's usual time if none was said", () => {
  expect(run({ type: "rest", do: "start", seconds: null }, null).tools.startRest).toHaveBeenCalledWith(90);
  expect(run({ type: "rest", do: "start", seconds: 120 }, null).tools.startRest).toHaveBeenCalledWith(120);
});

it("moves between exercises and says the name, or that there are no more", () => {
  const next = run({ type: "go", to: "next" }, null, "Back squat");
  expect(next.tools.go).toHaveBeenCalledWith("next");
  expect(next.message).toBe("Back squat.");
  expect(run({ type: "go", to: "next" }, null)).toMatchObject({ ok: true, message: VOICE_TEXT.en.lastExercise });
  expect(run({ type: "go", to: "previous" }, null)).toMatchObject({ ok: false, message: VOICE_TEXT.en.firstExercise });
});
