/**
 * The showcase page's scroll story, as plain maths: how far a part of the page
 * has scrolled, and where the drawn lifter is at that point.
 *
 * Everything is worked out from the scroll position alone, never from time. That's
 * what makes it run backwards when someone scrolls back up, and it lets tests
 * check it without a browser.
 */
import { MOVES, sideJoints, type Point, type SideMove } from "./moves";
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

/** Between two poses, for getting up from the bench or bringing the bar to the shoulders. */
function between(a: Joints, b: Joints, t: number): Joints {
  const mix = (p: Point, q: Point): Point => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  return Object.fromEntries(PARTS.map((p) => [p, mix(a[p], b[p])])) as unknown as Joints;
}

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
    const body = up < 1 ? between(pose(bench, 0), pose(deadlift, 0), up) : pose(deadlift, ease(ramp(s - 3, 0.4, 0.95)));
    return { ...body, bench: 1 - ramp(s - 3, 0, 0.2), reps: null };
  }
  const up = ease(ramp(s - 4, 0, 0.3));
  const body = up < 1 ? between(pose(deadlift, 1), pose(press, 0), up) : pose(press, ease(ramp(s - 4, 0.35, 0.85)));
  return { ...body, bench: 0, reps: null };
}

const [OVERHEAD, ON_FLOOR] = [press.to.hand![1], deadlift.from.hand![1]];
/** How far down the lifter's bar is: 0 overhead, 1 on the floor. For drawing only the bar. */
export const barHeight = ({ hand }: Pick<Lifter, "hand">): number => (hand[1] - OVERHEAD) / (ON_FLOOR - OVERHEAD);

/** The overhead press at the end of the page. */
export const lastLift = (t: number): Joints => pose(press, ease(t));
