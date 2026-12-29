/** The showcase page's scroll story: the same scroll position always gives the same drawing. */
import { expect, it } from "vitest";
import { CHAPTERS, lifterAt, passing, pinned, REPS } from "../src/lib/scrollStory";

it("counts five reps while the first chapter scrolls, and seven after the third", () => {
  expect([0, 0.21, 0.5, 0.999, 1, 1.9].map((s) => lifterAt(s).reps)).toEqual([0, 1, 2, 4, 5, 5]);
  expect(lifterAt(2.05).reps).toBe(REPS.first);
  expect(lifterAt(2.7).reps).toBe(REPS.fixed);
  expect(lifterAt(3.5).reps).toBeNull();
});

it("moves the bar down in the middle of a rep and back up at its end", () => {
  const top = lifterAt(0).hand[1];
  expect(lifterAt(0.5 / REPS.first).hand[1]).toBeGreaterThan(top + 20);
  expect(lifterAt(1 / REPS.first).hand[1]).toBeCloseTo(top, 3);
});

it("never jumps between chapters, so scrolling either way is smooth", () => {
  for (let s = 0; s < CHAPTERS.length; s += 0.002) {
    const [a, b] = [lifterAt(s), lifterAt(s + 0.002)];
    for (const part of ["hip", "head", "hand", "knee", "foot"] as const) {
      expect(Math.hypot(a[part][0] - b[part][0], a[part][1] - b[part][1]), `${part} at ${s}`).toBeLessThan(3);
    }
  }
});

it("measures how far a part has scrolled, and stays between 0 and 1", () => {
  expect([100, 0, -500, -1000, -3000].map((top) => pinned({ top, height: 2000 }, 1000))).toEqual([0, 0, 0.5, 1, 1]);
  expect(passing({ top: 1000, height: 200 }, 1000)).toBe(0);
  expect(passing({ top: 0, height: 200 }, 1000)).toBe(1);
});

it("lies on the bench for the set, then stands up without it", () => {
  expect([0, 1.5, 2.9].map((s) => lifterAt(s).bench)).toEqual([1, 1, 1]);
  expect(lifterAt(3.3).bench).toBe(0);
  // Heads are at the same height as hips on the bench, and far above them when standing.
  expect(lifterAt(0).head[1]).toBeCloseTo(lifterAt(0).hip[1], 3);
  expect(lifterAt(5).head[1]).toBeLessThan(lifterAt(5).hip[1] - 50);
});

it("keeps arms and legs the same length while getting up, and finishes the press before the scene leaves", () => {
  const far = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (let s = 3; s <= 5; s += 0.02) {
    const l = lifterAt(s);
    expect(far(l.hip, l.shoulder), `body at ${s}`).toBeCloseTo(42, 3);
    expect(far(l.hip, l.knee), `leg at ${s}`).toBeCloseTo(29, 0);
  }
  expect(lifterAt(4.55).hand).toEqual(lifterAt(5).hand);
});
