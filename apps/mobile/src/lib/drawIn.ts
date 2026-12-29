/** The sums behind charts that draw themselves. Only numbers, so tests can check that they always end on the real data. */

/** Fast at first, then it settles. */
export const settle = (t: number): number => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/** How far item `i` of `n` is when each starts a little after the one before. The last one ends with the whole. */
export function inTurn(t: number, i: number, n: number): number {
  const each = 0.55;
  const start = n > 1 ? (i / (n - 1)) * (1 - each) : 0;
  return t >= 1 ? 1 : settle((t - start) / each);
}

type Point = readonly [number, number];

/** The first part of a line, up to `t` of the way through its points. Its last point is the tip that moves. */
export function lineUpTo(points: readonly Point[], t: number): Point[] {
  const at = Math.min(1, Math.max(0, t)) * (points.length - 1);
  const whole = Math.floor(at);
  const drawn = points.slice(0, whole + 1);
  const a = points[whole];
  const b = points[whole + 1];
  if (a && b && at > whole) drawn.push([a[0] + (b[0] - a[0]) * (at - whole), a[1] + (b[1] - a[1]) * (at - whole)]);
  return drawn;
}

/**
 * A number on its way up, written the way it will be in the end: "12,300 kg", "62.5 kg", "24".
 * Words with more than one number, such as "85 × 8" or "1h 05m", stay as they are,
 * because a wrong set would look like a real one.
 */
export function countTo(text: string, t: number): string {
  const found = /^(\d[\d,]*)(\.\d+)?(\D*)$/.exec(text);
  if (!found || t >= 1) return text;
  const decimals = found[2] ? found[2].length - 1 : 0;
  const now = Number(found[1]!.replace(/,/g, "") + (found[2] ?? "")) * Math.max(0, t);
  const [whole, rest] = now.toFixed(decimals).split(".");
  return `${whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${rest ? `.${rest}` : ""}${found[3]}`;
}
