import { EXERCISES } from "@inko/shared";
import { WARMUPS } from "../src/lib/warmup";
import { describe, expect, it } from "vitest";
import { BODY, CUES, frontJoints, MOVES, reach, sideJoints, type Point } from "../src/lib/moves";

const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe("exercise movements", () => {
  it("has a movement and a cue for every exercise", () => {
    expect(EXERCISES.filter((e) => !MOVES[e.id] || !CUES[e.id]).map((e) => e.id)).toEqual([]);
  });

  it("keeps every arm and leg the same length, above the floor", () => {
    for (const [id, move] of [...Object.entries(MOVES), ...WARMUPS.map((w) => [w.id, w.move] as const)]) {
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const j = move.view === "side" ? sideJoints(move, t) : frontJoints(move, t, 1);
        expect(gap(j.shoulder, j.elbow), id).toBeCloseTo(BODY.upperArm, 1);
        expect(gap(j.elbow, j.hand), id).toBeCloseTo(BODY.forearm, 1);
        expect(gap(j.hip, j.knee), id).toBeCloseTo(BODY.thigh, 1);
        expect(gap(j.knee, j.foot), id).toBeCloseTo(BODY.shin, 1);
        for (const p of [j.shoulder, j.elbow, j.hand, j.hip, j.knee, j.foot]) expect(p[1], id).toBeLessThanOrEqual(138);
      }
    }
  });

  it("keeps planted feet and hands where they are", () => {
    for (const [id, move] of Object.entries(MOVES)) {
      if (move.view !== "side") continue;
      for (const t of [0, 0.5, 1]) {
        const j = sideJoints(move, t);
        if (move.from.foot && move.from.foot === move.to.foot) expect(gap(j.foot, move.from.foot), id).toBeLessThan(3);
      }
    }
    const push = MOVES.push_up;
    if (push?.view === "side") for (const t of [0, 0.5, 1]) expect(gap(sideJoints(push, t).hand, [142, 134])).toBeLessThan(2);
  });

  it("stops at full stretch when the target is too far", () => {
    expect(reach([0, 0], [100, 0], 22, 21, 1).end[0]).toBeCloseTo(43, 1);
  });
});
