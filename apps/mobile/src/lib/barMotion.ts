/**
 * How the week's bar moves as its plates go on: one after the other they slide in
 * from the ends, speed up and hit the plate before. The bar whips each time, as a
 * loaded bar does. Only numbers here, so it can be tested without drawing anything.
 */
const WAIT_MS = 350;
const EACH_MS = 300;
const SLIDE_MS = 380;
/** The bar is still again by then. */
const SETTLE_MS = 900;

/** When a plate hits the one before it. */
const lands = (i: number) => WAIT_MS + i * EACH_MS + SLIDE_MS;

/** How long it all takes for this many plates on each side. */
export const loadingMs = (plates: number) => (plates ? lands(plates - 1) + SETTLE_MS : 0);

/** How far out plate `i` still is: 1 before it starts, 0 once it's on. */
export function plateOut(ms: number, i: number): number {
  const t = Math.min(1, Math.max(0, (ms - (lands(i) - SLIDE_MS)) / SLIDE_MS));
  return 1 - t * t;
}

/** How far the ends of the bar dip, from about -1 to 1. Every plate that lands makes it whip again. */
export function whip(ms: number, plates: number): number {
  let bend = 0;
  for (let i = 0; i < plates; i++) {
    const since = (ms - lands(i)) / 1000;
    if (since > 0) bend += Math.exp(-since * 6) * Math.sin(since * 30);
  }
  // Still, not almost still, at the end.
  return ms >= loadingMs(plates) ? 0 : bend;
}
