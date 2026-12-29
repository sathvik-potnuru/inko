/** Charts that draw themselves must always end on the real numbers. */
import { describe, expect, it } from "vitest";
import { countTo, inTurn, lineUpTo, settle } from "../src/lib/drawIn";

describe("charts that draw themselves", () => {
  it("ends every bar at its full height, one after the other", () => {
    for (const n of [1, 2, 8]) for (let i = 0; i < n; i++) expect(inTurn(1, i, n)).toBe(1);
    for (let i = 0; i < 8; i++) expect(inTurn(0, i, 8)).toBe(0);
    for (let t = 0; t <= 1; t += 0.05) for (let i = 1; i < 8; i++) expect(inTurn(t, i, 8)).toBeLessThanOrEqual(inTurn(t, i - 1, 8));
    expect([settle(-1), settle(0), settle(1), settle(2)]).toEqual([0, 0, 1, 1]);
  });

  it("grows a line from its first point to its last, through all of them", () => {
    const points = [[0, 0], [10, 20], [20, 0]] as const;
    expect(lineUpTo(points, 0)).toEqual([[0, 0]]);
    expect(lineUpTo(points, 0.25)).toEqual([[0, 0], [5, 10]]);
    expect(lineUpTo(points, 1)).toEqual(points);
    expect(lineUpTo([[3, 4]], 0.5)).toEqual([[3, 4]]);
  });

  it("counts in the way the number is written", () => {
    expect(countTo("12,300 kg", 0.5)).toBe("6,150 kg");
    expect(countTo("62.5 kg", 0.5)).toBe("31.3 kg");
    expect(countTo("24", 0)).toBe("0");
    for (const text of ["12,300 kg", "62.5 kg", "24", "0", "53m"]) expect(countTo(text, 1)).toBe(text);
  });

  it("never shows a set or a time that wasn't real", () => {
    for (const text of ["85 × 8", "1h 05m", "1:15", "–", ""]) expect(countTo(text, 0.4)).toBe(text);
  });
});
