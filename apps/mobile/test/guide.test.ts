/** The demo's guide: what ticks a step, where it goes next, and what it points at. */
import { beforeEach, describe, expect, it } from "vitest";
import { GUIDE_START, hideTips, markSteps, nextTip, setMic, showStep, skipStep, useDemo } from "../src/lib/demoMode";
import { STEPS, stepsFromChange, stepsFromPage, tipFor, type StepId, type Where } from "../src/lib/guide";
import { placeTip } from "../src/lib/guideTargets";
import type { Workout } from "../src/lib/types";

const now = () => useDemo.getState();
const at = (more: Partial<Where> = {}): Where => ({ path: "/workout", inWorkout: true, lang: null, voice: true, touch: false, mic: "idle", ...more });

beforeEach(() => useDemo.setState({ on: true, ...GUIDE_START }));

describe("moving through the guide", () => {
  it("asks first, and can be put away and brought back", () => {
    expect(now().showing).toBe("hello");
    hideTips();
    markSteps(["set"]);
    expect(now()).toMatchObject({ showing: null, done: ["set"] });
    showStep("fix");
    expect(now()).toMatchObject({ showing: "fix", list: false });
  });

  it("can skip every step, one at a time, to the end", () => {
    nextTip();
    for (const { id } of STEPS) {
      expect(now().showing).toBe(id);
      skipStep();
    }
    expect(now()).toMatchObject({ showing: "end", done: [], skipped: STEPS.map((s) => s.id) });
  });

  it("says a step is done and waits for Next", () => {
    nextTip();
    markSteps(["set"]);
    expect(now()).toMatchObject({ showing: "set", praise: true });
    nextTip();
    expect(now()).toMatchObject({ showing: "fix", praise: false });
  });

  it("follows someone who goes on without tapping Next", () => {
    nextTip();
    markSteps(["set"]);
    markSteps(["fix"]);
    expect(now()).toMatchObject({ showing: "fix", praise: true });
  });

  it("stays on its step when something else gets done", () => {
    nextTip();
    markSteps(["progress"]);
    expect(now()).toMatchObject({ showing: "set", praise: false, done: ["progress"] });
  });

  it("never goes back after an early Finish", () => {
    nextTip();
    markSteps(["set"]);
    nextTip();
    markSteps(["finish"]);
    expect(now()).toMatchObject({ showing: "finish", praise: true });
    nextTip();
    expect(now().showing).toBe("progress");
    markSteps(["progress"]);
    nextTip();
    expect(now().showing).toBe("end");
  });

  it("lets someone do a skipped or finished step again", () => {
    nextTip();
    skipStep();
    showStep("set");
    markSteps(["set"]);
    expect(now()).toMatchObject({ skipped: [], done: ["set"], praise: true });
    showStep("set");
    expect(now().praise).toBe(false);
    markSteps(["set"]);
    expect(now()).toMatchObject({ done: ["set"], praise: true });
  });

  it("does nothing outside the demo", () => {
    useDemo.setState({ on: false });
    markSteps(["set"]);
    setMic("listening");
    expect(now()).toMatchObject({ done: [], mic: "idle" });
  });
});

describe("asking how it's going", () => {
  // It could never be ticked after Finish: it needed a workout, and the tip said to open Progress.
  it.each([true, false])("is done on Progress, in a workout: %s", (inWorkout) => {
    showStep("ask");
    expect(tipFor("ask", at({ inWorkout, touch: true, path: "/" }))).toMatchObject({ action: "progress", target: "progress" });
    markSteps(stepsFromPage("/progress", now().showing));
    expect(now()).toMatchObject({ showing: "ask", praise: true });
  });

  it("isn't ticked by looking at Progress for another reason", () => {
    expect(stepsFromPage("/progress", "set")).toEqual(["progress"]);
    expect(stepsFromPage("/train", "ask")).toEqual([]);
  });
});

describe("what a tip says", () => {
  it("answers the mic", () => {
    expect(tipFor("set", at())).toMatchObject({ target: "mic", say: "Bench 65 kilo, 8 reps", other: "touch" });
    expect(tipFor("set", at({ mic: "listening" }))).toMatchObject({ target: "mic", say: "Bench 65 kilo, 8 reps" });
    expect(tipFor("set", at({ mic: "thinking" })).say).toBeUndefined();
    expect(tipFor("set", at({ lang: "te" })).say).toContain("బెంచ్");
    expect(tipFor("set", at({ lang: "ta" })).say).toContain("Bench");
  });

  it("never mentions the mic when there is no voice", () => {
    for (const { id } of STEPS) {
      const tip = tipFor(id, at({ voice: false }));
      expect(tip.say ?? tip.other).toBeUndefined();
      expect(tip.target).not.toBe("mic");
    }
  });

  it("always gives a way on: something to point at, or a button", () => {
    for (const { id } of STEPS)
      for (const inWorkout of [true, false])
        for (const path of ["/", "/workout", "/progress"])
          for (const touch of [true, false]) {
            const tip = tipFor(id, at({ inWorkout, path, touch }));
            expect(tip.target ?? tip.action, `${id} ${path}`).toBeTruthy();
          }
  });
});

describe("what ticks a step", () => {
  const workout = (sets: [string, number, boolean][]): Workout => ({
    id: "w", name: "", routineId: null, startedAt: "", endedAt: null, notes: "",
    exercises: [{ id: "e", exerciseId: "bench_press", restSeconds: 30, notes: "", sets: sets.map(([id, reps, done]) => ({ id, type: "normal", weightKg: 65, reps, seconds: null, done })) }],
  });
  const change = (a: Workout | null, b: Workout | null, workouts: Workout[] = []): StepId[] => stepsFromChange({ active: b, workouts }, { active: a, workouts: [] });

  it("is what really changed", () => {
    expect(change(workout([["a", 8, false]]), workout([["a", 8, true]]))).toEqual(["set"]);
    expect(change(workout([["a", 8, true]]), workout([["a", 10, true]]))).toEqual(["fix"]);
    expect(change(workout([["a", 8, true]]), null, [workout([["a", 8, true]])])).toEqual(["finish"]);
    // Discarding isn't finishing, and typing in another set isn't doing one.
    expect(change(workout([["a", 8, true]]), null)).toEqual([]);
    expect(change(workout([["a", 8, true], ["b", 8, false]]), workout([["a", 8, true], ["b", 9, false]]))).toEqual([]);
  });
});

describe("where a tip goes", () => {
  const phone = { width: 360, height: 740 };
  const tip = { width: 330, height: 170 };

  it("stays above the whole voice bar, so Inko's answer shows", () => {
    const mic = { x: 280, y: 660, width: 60, height: 60 };
    expect(placeTip(phone, tip, mic, { x: 16, y: 560, width: 328, height: 160 })).toMatchObject({ above: true, top: 560 - 14 - 170 });
  });

  it("goes below things at the top, and never off the screen", () => {
    const at = placeTip(phone, tip, { x: 300, y: 60, width: 60, height: 40 }, null);
    expect(at).toMatchObject({ above: false, top: 114, left: 18 });
    expect(at.arrow).toBeLessThanOrEqual(306);
    for (const x of [0, 170, 340]) {
      for (const y of [0, 365, 720]) {
        const p = placeTip(phone, tip, { x, y, width: 20, height: 20 }, null);
        expect(p.left >= 0 && p.left + tip.width <= phone.width && p.top >= 0 && p.top + tip.height <= phone.height).toBe(true);
      }
    }
  });
});
