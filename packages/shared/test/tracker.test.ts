import { describe, expect, it } from "vitest";
import {
  applyActions, dayOf, describeSet, editSet, EMPTY_TRACKER, goalProgress, lastSetOf, monthGrid, removeSet,
  repeatLast, searchExercises, streak, undoLast, weekOf, type Action, type TrackerState,
} from "../src";

const now = new Date(2026, 11, 26, 18, 0); // Saturday evening
const today = "2026-12-26";
let n = 0;
const cmd = (at = now) => ({ id: `c${++n}`, now: at });
const log = (sets: number, reps: number | null = 8, weight_kg: number | null = 60, mode: "add" | "day_total" = "add"): Action => ({
  type: "log_sets", exercise_id: "back_squat", mode, groups: [{ sets, reps, weight_kg }],
});
const run = (state: TrackerState, ...actions: Action[]) => applyActions(state, actions, cmd());
const reps = (state: TrackerState) => state.sets.map((s) => s.reps);

describe("logging", () => {
  it("adds sets", () => expect(reps(run(EMPTY_TRACKER, log(3)).state)).toEqual([8, 8, 8]));
  it("brings a day total up, leaves an equal one, and asks about a lower one", () => {
    const two = run(EMPTY_TRACKER, log(2)).state;
    expect(run(two, log(4, 8, 60, "day_total")).state.sets).toHaveLength(4);
    expect(run(two, log(2, 8, 60, "day_total")).state).toBe(two);
    expect(run(two, log(1, 8, 60, "day_total"))).toEqual({ state: two, problem: "lower_total" });
  });
  it("saves a repeated command id once", () => {
    const c = cmd();
    const once = applyActions(EMPTY_TRACKER, [log(1)], c).state;
    expect(applyActions(once, [log(1)], c).state).toBe(once);
  });
  it("gives every set of a command its own id", () => {
    const { sets } = run(EMPTY_TRACKER, log(2), log(2)).state;
    expect(new Set(sets.map((s) => s.id)).size).toBe(4);
  });
});

describe("repeat", () => {
  it("adds the last set again", () => {
    const state = repeatLast(run(EMPTY_TRACKER, log(1, 10, 80)).state, cmd()).state;
    expect(state.sets).toHaveLength(2);
    expect(state.sets[1]).toMatchObject({ exercise_id: "back_squat", reps: 10, weight_kg: 80 });
  });
  it("doesn't repeat yesterday's set", () => {
    const y = applyActions(EMPTY_TRACKER, [log(1)], cmd(new Date(2026, 11, 25, 18))).state;
    expect(repeatLast(y, cmd()).problem).toBe("nothing_to_repeat");
  });
});

describe("undo", () => {
  it("reverses one command at a time, then says there is nothing left", () => {
    const a = run(EMPTY_TRACKER, log(2)).state;
    const b = run(a, log(3)).state;
    const once = undoLast(b).state;
    expect(once).toEqual(a);
    expect(undoLast(once).state).toEqual(EMPTY_TRACKER);
    expect(undoLast(EMPTY_TRACKER).problem).toBe("nothing_to_undo");
  });
  it("removes both parts of one sentence together", () => {
    expect(undoLast(run(EMPTY_TRACKER, log(1), log(2)).state).state.sets).toHaveLength(0);
  });
  it("puts deleted and edited sets back exactly as they were", () => {
    const a = applyActions(EMPTY_TRACKER, [{ type: "log_sets", exercise_id: "back_squat", mode: "add",
      groups: [10, 8, 6].map((r) => ({ sets: 1, reps: r, weight_kg: 60 })) }], cmd()).state;
    expect(undoLast(removeSet(a, a.sets[1]!.id, cmd())).state).toEqual(a);
    expect(undoLast(editSet(a, a.sets[0]!.id, { reps: 12 }, cmd())).state).toEqual(a);
  });
  it("restores the goal that was replaced", () => {
    const goal = (target: number): Action => ({ type: "set_goal", kind: "week_days", exercise_id: null, target });
    const a = run(EMPTY_TRACKER, goal(4)).state;
    const b = run(a, goal(5)).state;
    expect(b.goals.map((g) => g.target)).toEqual([5]);
    expect(undoLast(b).state.goals.map((g) => g.target)).toEqual([4]);
  });
  it("ignores an edit that changed nothing", () => {
    const a = run(EMPTY_TRACKER, log(1)).state;
    expect(editSet(a, a.sets[0]!.id, { reps: 8 }, cmd())).toBe(a);
  });
});

describe("fix last", () => {
  const fix = { type: "fix_last", which: "all", exercise_id: null, sets: null, reps: null, weight_kg: null } as const;
  const start = () => run(run(EMPTY_TRACKER, log(1, 5)).state, log(3, null)).state;
  it("fixes the whole last entry, or only its last set", () => {
    expect(reps(run(start(), { ...fix, reps: 10 }).state)).toEqual([5, 10, 10, 10]);
    expect(reps(run(start(), { ...fix, which: "last_set", reps: 10 }).state)).toEqual([5, null, null, 10]);
  });
  it("adds or drops sets, and undoes cleanly", () => {
    const a = start();
    expect(run(a, { ...fix, sets: 5 }).state.sets).toHaveLength(6);
    const fewer = run(a, { ...fix, sets: 1 }).state;
    expect(fewer.sets).toHaveLength(2);
    expect(undoLast(fewer).state).toEqual(a);
  });
  it("says when there is nothing to fix", () => expect(run(EMPTY_TRACKER, { ...fix, reps: 1 }).problem).toBe("nothing_to_fix"));
});

describe("days", () => {
  it("counts 1 AM as the evening before, and 4 AM as a new day", () => {
    expect(dayOf(new Date(2026, 11, 26, 1))).toBe("2026-12-25");
    expect(dayOf(new Date(2026, 11, 26, 4))).toBe(today);
    expect(dayOf(new Date(2027, 0, 1, 2))).toBe("2026-12-31");
  });
  it("starts the week on Monday", () => {
    expect(weekOf(today)).toEqual(["21", "22", "23", "24", "25", "26", "27"].map((d) => `2026-12-${d}`));
    expect(weekOf("2026-12-27")[0]).toBe("2026-12-21"); // a Sunday
  });
  it("draws every day of a month once", () => {
    for (const [month, days] of [["2026-12", 31], ["2027-02", 28], ["2028-02", 29], ["2027-08", 31]] as const) {
      expect(monthGrid(month).flat().filter(Boolean)).toHaveLength(days);
    }
  });
  it("keeps the streak alive until today is over", () => {
    const on = (state: TrackerState, d: number) => applyActions(state, [log(1)], cmd(new Date(2026, 11, d, 18))).state;
    const s = on(on(EMPTY_TRACKER, 24), 25);
    expect(streak(s, today)).toBe(2);
    expect(streak(on(s, 26), today)).toBe(3);
    expect(streak(s, "2026-12-27")).toBe(0);
  });
});

describe("goals and lookups", () => {
  it("counts sets for today's goal and days for the week's", () => {
    const s = run(EMPTY_TRACKER, log(3),
      { type: "set_goal", kind: "day_sets", exercise_id: "back_squat", target: 5 },
      { type: "set_goal", kind: "week_days", exercise_id: null, target: 4 }).state;
    expect(goalProgress(s, today).map((g) => g.done)).toEqual([3, 1]);
    expect(goalProgress(s, "2026-12-27").map((g) => g.goal.kind)).toEqual(["week_days"]);
  });
  it("finds the latest set by day, even if an older day was filled in later", () => {
    const a = run(EMPTY_TRACKER, log(1, 5)).state;
    const b = applyActions(a, [log(1, 12)], cmd(), "2026-12-20").state;
    expect(lastSetOf(b, "back_squat")?.reps).toBe(5);
  });
  it("finds exercises by nickname first", () => {
    expect(searchExercises("bench")[0]?.id).toBe("flat_barbell_bench");
    expect(searchExercises("pull up")[0]?.id).toBe("pull_up");
    expect(searchExercises("legs").length).toBeGreaterThan(5);
    expect(searchExercises("zzz")).toEqual([]);
  });
  it("describes sets with missing details", () => {
    expect(describeSet({ reps: 8, weight_kg: 60 })).toBe("60 kg × 8");
    expect(describeSet({ reps: null, weight_kg: null })).toBe("Done");
  });
});
