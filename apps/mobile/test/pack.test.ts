import { expect, it } from "vitest";
import { pack, zoomFor } from "../src/lib/pack";

const h = (...heights: number[]) => heights.map((height) => ({ height }));

it("puts each card under the shortest column, and stretches the others to the same end", () => {
  const { places, height } = pack(h(100, 40, 30, 50), 2, 10);
  expect(places).toEqual([
    { column: 0, top: 0, height: 140 },
    { column: 1, top: 0, height: 40 },
    { column: 1, top: 50, height: 30 },
    { column: 1, top: 90, height: 50 },
  ]);
  expect(height).toBe(140);
});

it("shares the empty space between a column's cards", () => {
  const { places } = pack(h(100, 30, 40), 2, 10);
  expect(places.slice(1)).toEqual([
    { column: 1, top: 0, height: 40 },
    { column: 1, top: 50, height: 50 },
  ]);
});

it("starts a full card below every column, with no gap above it", () => {
  const { places, height } = pack([{ height: 80, full: true }, ...h(50, 20), { height: 30, full: true }], 2, 10);
  expect(places).toEqual([
    { column: 0, top: 0, height: 80 },
    { column: 0, top: 90, height: 50 },
    { column: 1, top: 90, height: 50 },
    { column: 0, top: 150, height: 30 },
  ]);
  expect(height).toBe(180);
});

it("reaches the given height, and gives more of the space to cards that grow more", () => {
  const { places, height } = pack([{ height: 100, grow: 2 }, { height: 60 }, { height: 20 }], 2, 10, 150);
  expect(places).toEqual([
    { column: 0, top: 0, height: 150 },
    { column: 1, top: 0, height: 90 },
    { column: 1, top: 100, height: 50 },
  ]);
  expect(height).toBe(150);
  const one = pack([{ height: 50, grow: 2 }, { height: 20 }], 1, 10, 110);
  expect(one.places.map((p) => [p.top, p.height])).toEqual([[0, 70], [80, 30]]);
  expect(pack(h(100), 1, 10, 40).height).toBe(100);
});

it("enlarges the board on large screens only, and not without limit", () => {
  expect(zoomFor(1078, 594)).toBe(1);
  expect(zoomFor(1375, 1200)).toBe(1.25);
  expect(zoomFor(1375, 748)).toBeCloseTo(1.1);
  expect(zoomFor(4000, 3000)).toBe(1.5);
});

it("is a plain list in one column, and works with few cards or none", () => {
  expect(pack(h(10, 20), 1, 5).places.map((p) => p.top)).toEqual([0, 15]);
  expect(pack(h(10), 3, 5)).toEqual({ places: [{ column: 0, top: 0, height: 10 }], height: 10 });
  expect(pack([], 3, 10).height).toBe(0);
});
