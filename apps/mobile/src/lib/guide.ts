/**
 * The demo's guide: five things to try, and what each tip says and points at.
 *
 * Tips point at the real buttons and people do the real thing, so there is no
 * separate tutorial to sit through. Every tip can be skipped, and the guide never
 * goes back by itself to a step someone has passed. A step is ticked from what
 * changed in the app, never from tapping the tip.
 *
 * This file holds only rules, so tests can check them. components/Guide.tsx draws them.
 */
import type { Lang } from "./signInText";
import type { Workout, WorkoutSet } from "./types";

export type StepId = "set" | "fix" | "ask" | "finish" | "progress";

/** Parts of the screen a tip can point at. Screens name them with `guideRef`. "voice" is the mic with Inko's answer above it. */
export type TargetId = "mic" | "voice" | "set" | "doneSet" | "finish" | "progress" | "doing" | "records";

/** What the mic is doing, so the tip can answer it. */
export type VoiceState = "idle" | "listening" | "thinking";

export interface Step {
  id: StepId;
  title: string;
  /** What to say, for steps done by voice. */
  say?: Partial<Record<Lang, string>> & { en: string };
}

/**
 * One workout from start to finish, then the charts. The sentences exist in the
 * languages someone on the team has checked. Others see English.
 */
export const STEPS: readonly Step[] = [
  { id: "set", title: "Log a set by talking", say: { en: "Bench 65 kilo, 8 reps", hi: "बेंच 65 किलो, 8 reps", te: "బెంచ్ 65 కిలోలు, 8 reps" } },
  { id: "fix", title: "Fix a mistake", say: { en: "No, 10 reps", hi: "नहीं, 10 reps", te: "కాదు, 10 reps" } },
  { id: "ask", title: "Ask how it's going", say: { en: "How am I doing this week?", hi: "इस हफ्ते मेरी progress कैसी है?", te: "ఈ వారం నా progress ఎలా ఉంది?" } },
  { id: "finish", title: "Finish and see your records" },
  { id: "progress", title: "See 8 weeks of progress" },
];

export const stepById = (id: StepId): Step => STEPS.find((s) => s.id === id)!;

export const wordsToSay = (step: Step, lang: Lang | null): string | null => step.say?.[lang ?? "en"] ?? step.say?.en ?? null;

/**
 * The next step nobody has done or skipped, looking only forward. Someone who
 * finishes the workout early goes on to the charts instead of being sent back.
 */
export function stepAfter(current: StepId | null, passed: readonly StepId[]): StepId | null {
  const from = current === null ? 0 : STEPS.findIndex((s) => s.id === current) + 1;
  return STEPS.slice(from).find((s) => !passed.includes(s.id))?.id ?? null;
}

/** A button on a tip that takes people to where the step is done. */
export type TipAction = "start" | "resume" | "progress";

export interface Tip {
  /** Takes the place of the step's own title. */
  title?: string;
  text?: string;
  /** The sentence to say, shown large. */
  say?: string;
  target: TargetId | null;
  action?: TipAction;
  /** Offers the other way to do it: typing instead of talking, or back to the mic. */
  other?: "touch" | "voice";
}

export interface Where {
  path: string;
  inWorkout: boolean;
  lang: Lang | null;
  /** False when there is no voice server. Then only the ways by touch are shown. */
  voice: boolean;
  /** Whether the person chose to do it by touch. */
  touch: boolean;
  mic: VoiceState;
}

/** What to show for a step that isn't done yet, on the page the person is on. */
export function tipFor(id: StepId, at: Where): Tip {
  if (id === "progress") return { text: "Arjun has trained for 8 weeks. Open Progress to see the charts, records and calendar.", target: "progress", action: "progress" };

  // Asking also works without a workout or a mic: the same answer is always on Progress.
  if (id === "ask" && (!at.inWorkout || at.touch || !at.voice)) {
    return {
      text: 'Progress always answers this in words, at the top. It works offline too.',
      target: "progress",
      action: "progress",
      ...(at.inWorkout && at.voice && { other: "voice" as const }),
    };
  }
  if (!at.inWorkout) {
    const text = id === "finish" ? "Start a workout and do a set. Then you can finish it." : id === "fix" ? "Start a workout and do a set. Then change it." : "Start Arjun's chest day, then say your first set.";
    return { text, target: null, action: "start" };
  }
  if (at.path !== "/workout") return { text: "Your workout is still going.", target: null, action: "resume" };

  if (id === "finish") return { text: "Tap Finish. Sets you haven't done are left out.", target: "finish" };

  if (at.touch || !at.voice) {
    const text = id === "set" ? "Tap the weight and type 65. Then tap the tick." : "Tap the reps of a finished set and type another number.";
    return { ...(id === "set" && { title: "Log a set" }), text, target: id === "set" ? "set" : "doneSet", ...(at.voice && { other: "voice" as const }) };
  }
  const say = wordsToSay(stepById(id), at.lang)!;
  // Only a title and the words, so the set being filled in stays visible on a small phone.
  if (at.mic === "thinking") return { title: "Working it out…", target: "mic" };
  if (at.mic === "listening") return { title: "Say it. The mic turns off by itself:", say, target: "mic" };
  const title = id === "set" ? "Tap the mic and say:" : id === "fix" ? "Did 10, not 8? Tap and say:" : "Tap the mic and ask:";
  return { title, say, target: "mic", other: "touch" };
}

/** What a tip says once its step is done, and what it points at on a page. */
export const PRAISE: Record<StepId, { title: string; text: string; at?: Record<string, TargetId> }> = {
  set: { title: "Set done", text: "It's filled in and ticked, and the rest timer has started.", at: { "/workout": "doneSet" } },
  fix: { title: "Fixed", text: "Only that number changed. The rest of the set stayed.", at: { "/workout": "doneSet" } },
  ask: { title: "That's your week", text: "Inko counts it from your workouts, so the numbers are always right.", at: { "/progress": "doing", "/workout": "voice" } },
  finish: { title: "Workout saved", text: "This is its summary, with any new records.", at: { "/history": "records" } },
  progress: { title: "8 weeks at a glance", text: "Every number here comes from Arjun's workouts, with yours added." },
};

const finishedSets = (w: Workout | null): Map<string, WorkoutSet> =>
  new Map((w?.exercises ?? []).flatMap((e) => e.sets).filter((s) => s.done).map((s) => [s.id, s]));

type Watched = { active: Workout | null; workouts: Workout[] };

/** Steps done by a change to the workouts. */
export function stepsFromChange(next: Watched, prev: Watched): StepId[] {
  const steps: StepId[] = [];
  if (next.active && next.active !== prev.active) {
    const before = finishedSets(prev.active);
    const after = [...finishedSets(next.active)];
    if (after.some(([id]) => !before.has(id))) steps.push("set");
    // The same set, finished before and after, with another number in it.
    const changed = after.some(([id, s]) => {
      const old = before.get(id);
      return old && (old.weightKg !== s.weightKg || old.reps !== s.reps || old.seconds !== s.seconds);
    });
    if (changed) steps.push("fix");
  }
  if (prev.active && next.workouts.some((w) => w.id === prev.active!.id)) steps.push("finish");
  return steps;
}

/**
 * Steps done by opening a page. Progress also answers "How am I doing?", so it
 * counts for that step when its tip is showing, during a workout or not.
 */
export function stepsFromPage(path: string, showing: string | null): StepId[] {
  if (path !== "/progress") return [];
  return showing === "ask" ? ["ask", "progress"] : ["progress"];
}
