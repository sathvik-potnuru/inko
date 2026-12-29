/**
 * The showcase page's scroll story, as plain maths: how far a part of the page
 * has scrolled, and where the drawn lifter is at that point.
 *
 * Everything is worked out from the scroll position alone, never from time. That's
 * what makes it run backwards when someone scrolls back up, and it lets tests
 * check it without a browser.
 */
import { MOVES, sideJoints, type Point, type SideMove, type SidePose } from "./moves";
import type { PlayStep } from "./phoneBridge";

export const clamp01 = (n: number): number => Math.min(1, Math.max(0, n));

/** 0 before `from`, 1 after `to`, and straight in between. */
export const ramp = (n: number, from: number, to: number): number => clamp01((n - from) / (to - from));

/** Starts and ends gently. */
export const ease = (t: number): number => (1 - Math.cos(Math.PI * clamp01(t))) / 2;

/** What the maths needs to know about a part of the page: where it is in the window. */
export interface Place {
  top: number;
  height: number;
}

/** For a tall part whose picture stays in place: 0 when it reaches the top, 1 when it lets go. */
export const pinned = ({ top, height }: Place, view: number): number => clamp01(-top / Math.max(1, height - view));

/** For a part that passes by: 0 when it comes in at the bottom, 1 when it's a little above the middle. */
export const passing = ({ top, height }: Place, view: number): number => ramp(view - (top + height / 2), view * 0.05, view * 0.62);

/** The chapters beside the phone, in order. Each is also a step the phone plays. */
export const CHAPTERS = ["start", "set", "fix", "finish", "progress"] as const satisfies readonly PlayStep[];

/** The set in the story: 5 reps are lifted, then two more turn it into 7. Few, so the scroll is short. */
export const REPS = { first: 5, fixed: 7 } as const;

export interface Lifter {
  hip: Point;
  shoulder: Point;
  head: Point;
  elbow: Point;
  hand: Point;
  knee: Point;
  foot: Point;
  /** How much of the bench is there: 1 while lying on it, 0 once standing. */
  bench: number;
  /** Repetitions finished so far, or null when none are being counted. */
  reps: number | null;
}

type Joints = Omit<Lifter, "bench" | "reps">;
const bench = MOVES.flat_barbell_bench as SideMove;
const deadlift = MOVES.deadlift as SideMove;
const press = MOVES.overhead_press as SideMove;

const PARTS = ["hip", "shoulder", "head", "elbow", "hand", "knee", "foot"] as const;
const pose = (move: SideMove, t: number): Joints => {
  const j = sideJoints(move, t);
  return Object.fromEntries(PARTS.map((p) => [p, j[p]])) as unknown as Joints;
};

/**
 * From the end of one exercise to the start of the next, such as getting up from the bench.
 * The hips, the body's tilt, the hands and the feet move, and the joints follow from them, so
 * arms and legs keep their length. Mixing the joints themselves crumpled the body halfway.
 */
const change = (from: SidePose, to: SidePose): SideMove => ({ view: "side", from, to });
const getUp = change(bench.from, deadlift.from);
const toShoulders = change(deadlift.to, press.from);

/** Down and up again once for each whole number. */
const rep = (n: number): number => (1 - Math.cos(2 * Math.PI * n)) / 2;
/** Rounding must not hide a repetition that is finished. */
const whole = (n: number): number => Math.floor(n + 1e-6);

/**
 * The lifter at a point of the story.
 *
 * @param story chapters scrolled so far: 0 at the start, 1.5 halfway through the second
 */
export function lifterAt(story: number): Lifter {
  const s = Math.min(CHAPTERS.length, Math.max(0, story));
  if (s < 1) return { ...pose(bench, rep(s * REPS.first)), bench: 1, reps: whole(s * REPS.first) };
  if (s < 2) return { ...pose(bench, 0), bench: 1, reps: REPS.first };
  if (s < 3) {
    const extra = ramp(s - 2, 0.1, 0.7) * (REPS.fixed - REPS.first);
    return { ...pose(bench, rep(extra)), bench: 1, reps: REPS.first + whole(extra) };
  }
  if (s < 4) {
    const up = ease(ramp(s - 3, 0, 0.35));
    const body = up < 1 ? pose(getUp, up) : pose(deadlift, ease(ramp(s - 3, 0.4, 0.95)));
    return { ...body, bench: 1 - ramp(s - 3, 0, 0.2), reps: null };
  }
  // Done by 0.52, because the page moves on from the scene soon after that.
  const up = ease(ramp(s - 4, 0, 0.22));
  const body = up < 1 ? pose(toShoulders, up) : pose(press, ease(ramp(s - 4, 0.25, 0.52)));
  return { ...body, bench: 0, reps: null };
}

/** The overhead press at the end of the page: 0 with the bar at the shoulders, 1 with it overhead. */
export const lastLift = (t: number): Lifter => ({ ...pose(press, ease(t)), bench: 0, reps: null });
