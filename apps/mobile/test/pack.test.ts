import { expect, it } from "vitest";
import { pack } from "../src/lib/pack";

const h = (...heights: number[]) => heights.map((height) => ({ height }));

it("puts each card under the shortest column", () => {
  const { places, height } = pack(h(100, 40, 30, 50), 2, 10);
  expect(places).toEqual([{ column: 0, top: 0 }, { column: 1, top: 0 }, { column: 1, top: 50 }, { column: 1, top: 90 }]);
  expect(height).toBe(140);
});

it("starts a full card below every column, and the next cards below it", () => {
  const { places, height } = pack([{ height: 80, full: true }, ...h(50, 20), { height: 30, full: true }], 2, 10);
  expect(places).toEqual([{ column: 0, top: 0 }, { column: 0, top: 90 }, { column: 1, top: 90 }, { column: 0, top: 150 }]);
  expect(height).toBe(180);
});

it("is a plain list in one column, and empty without cards", () => {
  expect(pack(h(10, 20), 1, 5).places.map((p) => p.top)).toEqual([0, 15]);
  expect(pack([], 3, 10).height).toBe(0);
});
