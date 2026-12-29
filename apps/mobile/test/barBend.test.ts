import { expect, it } from "vitest";
import { barShape, bendFor, FULL_BEND, kick, settled, swing, type Spring } from "../src/lib/barBend";

/** Runs until it rests, and says how far it went and how long it took. */
function run(from: Spring, share: number, frame = 1 / 60) {
  let [spring, time, most] = [from, 0, from.angle];
  while (!settled(spring, share) && time < 10) {
    spring = swing(spring, share, frame);
    time += frame;
    most = Math.max(most, spring.angle);
  }
  return { spring, time, most };
}

it("swings past its new shape when a pair lands, then rests there", () => {
  const { spring, time, most } = run(kick({ angle: bendFor(0.6), speed: 0 }, 0.8, 1), 0.8);
  expect(most).toBeGreaterThan(bendFor(0.8) + 0.008);
  expect(most).toBeLessThan(FULL_BEND * 2);
  expect(spring.angle).toBeCloseTo(bendFor(0.8), 3);
  expect(time).toBeGreaterThan(0.4);
  expect(time).toBeLessThan(3);
});

it("comes back up when the plates leave", () => {
  expect(run(kick({ angle: FULL_BEND, speed: 0 }, 0, -1), 0).spring.angle).toBeCloseTo(0, 3);
});

it("rests in the same place on a slow computer", () => {
  const { spring, time } = run(kick({ angle: 0, speed: 0 }, 1, 1), 1, 0.5);
  expect(spring.angle).toBeCloseTo(FULL_BEND, 3);
  expect(time).toBeLessThan(10);
});

it("is straight without weight, and drops at both ends with it", () => {
  expect(barShape(195, 80, 88, 0)).toEqual({ shaft: "M107 80.00Q195 80.00 283 80.00", drop: 0, degrees: 0 });
  expect(barShape(195, 80, 88, FULL_BEND).drop).toBeGreaterThan(2);
});
