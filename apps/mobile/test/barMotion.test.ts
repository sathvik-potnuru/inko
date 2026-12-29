/** However it moves, the week's bar must end still, with every plate on it. */
import { describe, expect, it } from "vitest";
import { loadingMs, plateOut, whip } from "../src/lib/barMotion";

describe("loading the week's bar", () => {
  it("starts empty and ends full and still", () => {
    for (let plates = 1; plates <= 7; plates++) {
      for (let i = 0; i < plates; i++) {
        expect(plateOut(0, i)).toBe(1);
        expect(plateOut(loadingMs(plates), i)).toBe(0);
      }
      expect(whip(0, plates)).toBe(0);
      expect(whip(loadingMs(plates), plates)).toBe(0);
    }
  });

  it("puts the plates on in order", () => {
    for (let ms = 0; ms < loadingMs(4); ms += 20) for (let i = 1; i < 4; i++) expect(plateOut(ms, i)).toBeGreaterThanOrEqual(plateOut(ms, i - 1));
  });

  it("whips little enough to stay in the picture", () => {
    for (let ms = 0; ms < loadingMs(7); ms += 5) expect(Math.abs(whip(ms, 7))).toBeLessThan(1.4);
  });

  it("doesn't move without plates", () => {
    expect(loadingMs(0)).toBe(0);
    expect(whip(100, 0)).toBe(0);
  });
});
