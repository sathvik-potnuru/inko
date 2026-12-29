/** The phone on the showcase page plays the guide by itself, forwards, backwards and with steps left out. */
import { beforeEach, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({ Platform: { OS: "ios" }, AppState: { addEventListener: () => ({ remove() {} }) } }));
vi.mock("../src/db/persist", () => ({ boot: vi.fn(), reload: vi.fn() }));
vi.mock("../src/lib/sync", () => ({ withSyncPaused: (f: () => unknown) => f() }));
vi.mock("../src/lib/id", () => ({ newId: () => crypto.randomUUID() }));

import { resetDemo } from "../src/lib/demo";
import { useDemo } from "../src/lib/demoMode";
import { playStep, showPlayedTip } from "../src/lib/demoPlay";
import { PLAY_STEPS, type PlayStep } from "../src/lib/phoneBridge";
import { useStore } from "../src/store";

const firstSet = () => {
  const s = useStore.getState().active?.exercises[0]?.sets[0];
  return s && { done: s.done, ...(s.done && { kg: s.weightKg, reps: s.reps }) };
};
let before = 0;
beforeEach(() => {
  resetDemo();
  before = useStore.getState().workouts.length;
});

/** What must be true at a step, however it was reached. */
function check(step: PlayStep, page: string): void {
  const { active, workouts } = useStore.getState();
  expect(useDemo.getState().showing).toBeNull(); // Until its page is open.
  showPlayedTip(step);
  const { showing, praise } = useDemo.getState();
  if (step === "home") return expect([page, active, workouts.length, showing]).toEqual(["/", null, before, null]) as void;
  if (step === "finish" || step === "progress") {
    expect(active).toBeNull();
    expect(workouts).toHaveLength(before + 1);
    expect(page).toBe(step === "finish" ? `/history/${workouts[0]!.id}?summary=1` : "/progress");
  } else {
    expect(page).toBe("/workout");
    expect(workouts).toHaveLength(before);
    expect(firstSet()).toEqual(step === "start" ? { done: false } : { done: true, kg: 65, reps: step === "set" ? 8 : 10 });
  }
  expect([showing, praise]).toEqual(step === "start" ? ["set", false] : [step, true]);
}

it("shows the same thing at a step, whichever step came before", () => {
  for (const from of PLAY_STEPS) {
    for (const to of PLAY_STEPS) {
      if (from === to) continue;
      playStep(from, null);
      check(to, playStep(to, from));
    }
  }
});

it("clears what a visitor did when it plays again", () => {
  playStep("set", null);
  useStore.getState().finishWorkout();
  check("start", playStep("start", null));
});
