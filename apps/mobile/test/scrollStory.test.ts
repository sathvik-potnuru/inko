/** The showcase page's scroll story: the same scroll position always gives the same drawing. */
import { expect, it } from "vitest";
import { CHAPTERS, lifterAt, passing, pinned, REPS } from "../src/lib/scrollStory";

it("counts eight reps while the first chapter scrolls, and ten after the third", () => {
  expect([0, 0.13, 0.5, 0.999, 1, 1.9].map((s) => lifterAt(s).reps)).toEqual([0, 1, 4, 7, 8, 8]);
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
