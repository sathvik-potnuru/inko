/**
 * The demo's guide: five things to try, and how we know that someone did them.
 * A step is ticked from what changed in the app, never from tapping the step.
 */
import type { Lang } from "./signInText";
import type { Workout, WorkoutSet } from "./types";

export type StepId = "progress" | "set" | "fix" | "ask" | "finish";

export interface Step {
  id: StepId;
  title: string;
  /** What to say, for steps done by voice. */
  say?: Partial<Record<Lang, string>> & { en: string };
  /** How to do it, or how to do it without the mic. */
  hint: string;
}

/** The sentences exist in the languages someone on the team has checked. Others see English. */
export const STEPS: readonly Step[] = [
  { id: "progress", title: "See 8 weeks of progress", hint: "Charts, records and the calendar, already filled in." },
  {
    id: "set",
    title: "Log a set by talking",
    say: { en: "Bench 65 kilo, 8 reps", hi: "बेंच 65 किलो, 8 reps", te: "బెంచ్ 65 కిలోలు, 8 reps" },
    hint: "No mic? Tap the weight, type 65, then tap the tick.",
  },
  {
    id: "fix",
    title: "Fix a mistake",
    say: { en: "No, 10 reps", hi: "नहीं, 10 reps", te: "కాదు, 10 reps" },
    hint: "No mic? Tap the finished set and change its number.",
  },
  {
    id: "ask",
    title: "Ask how it's going",
    say: { en: "How am I doing this week?", hi: "इस हफ्ते मेरी progress कैसी है?", te: "ఈ వారం నా progress ఎలా ఉంది?" },
    hint: "No mic? Open Progress again and read \"How you're doing\".",
  },
  { id: "finish", title: "Finish and see your records", hint: "Tap Finish at the end of the workout." },
];

export const wordsToSay = (step: Step, lang: Lang | null): string | null => step.say?.[lang ?? "en"] ?? step.say?.en ?? null;

/** The first step that isn't done, or null when all are. */
export const nextStep = (done: readonly StepId[]): Step | null => STEPS.find((s) => !done.includes(s.id)) ?? null;

const finishedSets = (w: Workout | null): Map<string, WorkoutSet> =>
  new Map((w?.exercises ?? []).flatMap((e) => e.sets).filter((s) => s.done).map((s) => [s.id, s]));

type Watched = { active: Workout | null; workouts: Workout[] };

/** Steps done by a change to the workouts. */
export function stepsFromChange(next: Watched, prev: Watched): StepId[] {
  const steps: StepId[] = [];
  if (next.active && next.active !== prev.active) {
    const before = finishedSets(prev.active);
    const after = finishedSets(next.active);
    if (after.size > 0) steps.push("set");
    // The same set, finished before and after, with another number in it.
    const changed = [...after].some(([id, s]) => {
      const old = before.get(id);
      return old && (old.weightKg !== s.weightKg || old.reps !== s.reps || old.seconds !== s.seconds);
    });
    if (changed) steps.push("fix");
  }
  if (prev.active && next.workouts.some((w) => w.id === prev.active!.id)) steps.push("finish");
  return steps;
}

/** Steps done by opening a page. Progress during a workout is the way to "ask" without a mic. */
export function stepsFromPage(path: string, inWorkout: boolean, done: readonly StepId[]): StepId[] {
  if (path !== "/progress") return [];
  return inWorkout && done.includes("set") ? ["progress", "ask"] : ["progress"];
}
