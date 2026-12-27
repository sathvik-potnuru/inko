import type { PlanLine, PlanResult } from "@inko/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

let n = 0;
vi.mock("../src/lib/id", () => ({ newId: () => `id${++n}` }));
const { chooseExercise, dayTitle, parsePlan, planFrom, readyExercises, todaysDay } = await import("../src/lib/plan");
const { INITIAL, useStore } = await import("../src/store");
const { joinData } = await import("../src/lib/download");

const line = (patch: Partial<PlanLine> = {}): PlanLine => ({ written: "Bench 3x8", exercise_id: "flat_barbell_bench", sets: 3, reps: 8, weight_kg: 60, seconds: null, ...patch });
const day = (label: string, weekday: number | null = null, week: number | null = null, lines = [line()]) => ({ label, week, weekday, lines });
const planOf = (...days: PlanResult["days"]) => planFrom({ title: "", days });
const workout = (id: string, startedAt: string) => ({ id, name: "W", routineId: null, startedAt, endedAt: startedAt, notes: "", exercises: [] });
// A Monday, in local time like the phone's.
const monday = (add = 0, hour = 18) => new Date(2026, 11, 28 + add, hour);

beforeEach(() => useStore.setState({ ...INITIAL }));

it("joins lines of the same exercise into its sets, but never two unclear ones", () => {
  const [d] = planOf(day("Push", null, null, [line({ sets: 1 }), line({ sets: 2, weight_kg: 70, written: "then 70" }), line({ exercise_id: null }), line({ exercise_id: null })])).days;
  expect(d!.exercises.map((e) => e.sets.map((s) => s.weightKg))).toEqual([[60, 70, 70], [60, 60, 60], [60, 60, 60]]);
  expect(d!.exercises[0]!.written).toBe("Bench 3x8 · then 70");
});

it("names days with what the plan has", () => {
  const roadmap = planOf(day("Push", 0, 1), day("Monday", 0, 2), day("", null, 2));
  expect(roadmap.days.map((d) => dayTitle(d, roadmap))).toEqual(["Week 1 · Monday · Push", "Week 2 · Monday", "Week 2 · Day 3"]);
  const one = planOf(day(""));
  expect(dayTitle(one.days[0]!, one)).toBe("Today's goals");
});

it("asks once for a line that comes back in other weeks", () => {
  const odd = (written: string) => line({ exercise_id: null, written });
  const p = planOf(day("A", null, 1, [odd("Sled 2x20"), odd("Rope 2x20")]), day("A", null, 2, [odd("sled 3x25"), odd("")]));
  const done = chooseExercise(p, p.days[0]!.exercises[0]!.id, "leg_press");
  expect(done.days.map((d) => d.exercises.map((e) => e.exerciseId))).toEqual([["leg_press", null], ["leg_press", null]]);
});

it("keeps only the numbers an exercise is measured in", () => {
  const [d] = planOf(day("", null, null, [line({ exercise_id: "plank", seconds: 45 }), line({ exercise_id: null })])).days;
  expect(readyExercises(d!)).toEqual([{ exerciseId: "plank", sets: Array(3).fill({ type: "normal", weightKg: null, reps: null, seconds: 45 }) }]);
});

describe("today's day", () => {
  it("follows the days of the week, every week", () => {
    const p = planOf(day("Push", 0), day("Legs", 3));
    expect(todaysDay(p, [], monday())).toMatchObject({ day: { label: "Push" }, when: "today" });
    expect(todaysDay(p, [], monday(1))).toMatchObject({ day: { label: "Legs" }, when: "next" });
    // Past midnight still belongs to the day before.
    expect(todaysDay(p, [], monday(1, 2))).toMatchObject({ day: { label: "Push" }, when: "today" });
    p.days[0]!.workoutId = "w1";
    const did = [workout("w1", monday(0, 9).toISOString())];
    expect(todaysDay(p, did, monday())).toMatchObject({ day: { label: "Push" }, when: "done" });
    expect(todaysDay(p, did, monday(7))).toMatchObject({ day: { label: "Push" }, when: "today" });
  });

  it("goes in order without days of the week, and starts again", () => {
    const p = planOf(day("Push"), day("Pull"));
    expect(todaysDay(p, [], monday())).toMatchObject({ day: { label: "Push" }, when: "today" });
    p.days[0]!.workoutId = "w1";
    const did = [workout("w1", monday().toISOString())];
    expect(todaysDay(p, did, monday(1))).toMatchObject({ day: { label: "Pull" } });
    p.days[1]!.workoutId = "w2";
    did.push(workout("w2", monday(1).toISOString()));
    expect(todaysDay(p, did, monday(2))).toMatchObject({ day: { label: "Push" }, when: "today" });
  });

  it("goes through a roadmap once, week by week", () => {
    const p = planOf(day("A", 0, 1), day("B", 2, 1), day("C", 0, 2));
    p.days[0]!.workoutId = "w1";
    const did = [workout("w1", monday().toISOString())];
    expect(todaysDay(p, did, monday(2))).toMatchObject({ day: { label: "B" }, when: "today" });
    // B was missed, so it comes before week 2.
    expect(todaysDay(p, did, monday(7))).toMatchObject({ day: { label: "B" }, when: "next" });
    p.days[1]!.workoutId = "w2";
    did.push(workout("w2", monday(2).toISOString()));
    expect(todaysDay(p, did, monday(7))).toMatchObject({ day: { label: "C" }, when: "today" });
    p.days[2]!.workoutId = "w3";
    did.push(workout("w3", monday(7).toISOString()));
    expect(todaysDay(p, did, monday(8))).toBeNull();
  });

  it("doesn't count a discarded workout", () => {
    const p = planOf(day("Push"), day("Pull"));
    p.days[0]!.workoutId = "discarded";
    expect(todaysDay(p, [], monday())).toMatchObject({ day: { label: "Push" }, when: "today" });
  });
});

describe("using it", () => {
  const save = (...days: PlanResult["days"]) => {
    useStore.getState().setPlanDraft(planOf(...days));
    useStore.getState().savePlan();
    return useStore.getState().plan!;
  };

  it("leaves out unclear lines, and the numbers become goals", () => {
    const plan = save(day("Push", null, null, [line(), line({ exercise_id: null })]), day("Odd", null, null, [line({ exercise_id: null })]));
    expect(plan.days).toHaveLength(1);
    expect(useStore.getState().planDraft).toBeNull();
    useStore.getState().startPlanDay(plan.days[0]!.id);
    const { active } = useStore.getState();
    expect(active).toMatchObject({ name: "Push", exercises: [{ exerciseId: "flat_barbell_bench" }] });
    expect(active!.exercises[0]!.sets).toHaveLength(3);
    expect(active!.exercises[0]!.sets[0]).toMatchObject({ done: false, goal: { weightKg: 60, reps: 8, seconds: null } });
    expect(useStore.getState().plan!.days[0]!.workoutId).toBe(active!.id);
  });

  it("keeps a draft that has nothing to use", () => {
    useStore.getState().setPlanDraft(planOf(day("", null, null, [line({ exercise_id: null })])));
    useStore.getState().savePlan();
    expect(useStore.getState()).toMatchObject({ plan: null, planDraft: { days: [{}] } });
  });

  it("adds to a workout that's going without touching what's logged", () => {
    const plan = save(day("Push"));
    useStore.getState().startWorkout();
    useStore.getState().addExercises(["back_squat"]);
    const before = useStore.getState().active!;
    useStore.getState().startPlanDay(plan.days[0]!.id);
    const { active } = useStore.getState();
    expect(active!.id).toBe(before.id);
    expect(active!.name).toBe(before.name);
    expect(active!.exercises.map((e) => e.exerciseId)).toEqual(["back_squat", "flat_barbell_bench"]);
  });
});

describe("posts", () => {
  const post = { workoutId: "w1", caption: " Good one ", photos: ["a.jpg"] };

  it("keeps one post per workout, and drops it with the workout", () => {
    useStore.setState({ workouts: [workout("w1", monday().toISOString())] });
    useStore.getState().addPost(post);
    useStore.getState().addPost({ ...post, caption: "Better words" });
    expect(useStore.getState().posts).toMatchObject([{ caption: "Better words" }]);
    useStore.getState().deleteWorkout("w1");
    expect(useStore.getState().posts).toEqual([]);
  });

  it("follows its workout into an account, or goes when the phone's workouts are dropped", () => {
    const plan = { ...planOf(day("Push")) };
    plan.days[0]!.workoutId = "w1";
    useStore.setState({ workouts: [workout("w1", monday().toISOString())], plan });
    useStore.getState().addPost(post);
    const cloud = { profile: null, routines: [], workouts: [], customExercises: [] };
    const kept = joinData(cloud, useStore.getState(), true, "a@example.com");
    expect(kept.posts[0]!.workoutId).toBe(kept.workouts[0]!.id);
    expect(kept.plan!.days[0]!.workoutId).toBe(kept.workouts[0]!.id);
    expect(kept.workouts[0]!.id).not.toBe("w1");
    const dropped = joinData(cloud, useStore.getState(), false, "a@example.com");
    expect(dropped.posts).toEqual([]);
    expect(dropped.plan!.days[0]!.workoutId).toBeNull();
  });
});

it("ignores a saved plan that is broken", () => {
  expect(parsePlan("{oops")).toBeNull();
  expect(parsePlan('{"title":"x","days":[]}')).toBeNull();
  const p = planOf(day("Push"));
  expect(parsePlan(JSON.stringify(p))).toEqual(p);
});
