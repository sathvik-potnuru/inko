/**
 * A few minutes of easy moves before a workout. General guidance, not coaching:
 * nothing here uses weight, and none of it is saved as sets.
 */
import type { MuscleGroup } from "@inko/shared";
import { exerciseById } from "./exercises";
import type { BodyArea } from "./injuries";
import type { Move } from "./moves";

export interface WarmupMove {
  id: string;
  name: string;
  amount: string;
  cue: string;
  /** The muscle in colour on the figure. */
  muscle: MuscleGroup;
  /** Which kind of day it suits. */
  suits: readonly ("upper" | "lower")[];
  /** Left out when one of these is injured. */
  loads: readonly BodyArea[];
  move: Move;
}

const STAND = { hip: [98, 77], lean: 0, foot: [98, 134] } as const;

export const WARMUPS: readonly WarmupMove[] = [
  {
    id: "march", name: "March on the spot", amount: "1 minute", cue: "Lift your knees and swing your arms, easy pace",
    muscle: "legs", suits: ["upper", "lower"], loads: [],
    move: { view: "side", from: { ...STAND, foot2: [98, 134], arm: [-22, 25] }, to: { ...STAND, foot: [112, 105], foot2: [98, 134], arm: [28, 75] } },
  },
  {
    id: "shoulder_rolls", name: "Shoulder rolls", amount: "10 each way", cue: "Slow circles, up to your ears and back down",
    muscle: "shoulders", suits: ["upper"], loads: ["neck"],
    move: { view: "side", from: { ...STAND, arm: [0, 6], lift: 0 }, to: { ...STAND, arm: [0, 6], lift: 8 } },
  },
  {
    id: "arm_circles", name: "Arm circles", amount: "10 each way", cue: "Arms out to the sides, small circles that get bigger",
    muscle: "shoulders", suits: ["upper"], loads: ["shoulder"],
    move: {
      view: "front",
      from: { shoulderY: 35, hipY: 77, hand: [54, 50], foot: [14, 134] },
      to: { shoulderY: 35, hipY: 77, hand: [54, 22], foot: [14, 134] },
    },
  },
  {
    id: "easy_squats", name: "Easy squats", amount: "10 slow reps", cue: "No weight. Arms forward, only as low as feels good",
    muscle: "legs", suits: ["lower"], loads: ["knee", "hip", "ankle"],
    move: { view: "side", from: { ...STAND, arm: [70, 80] }, to: { hip: [76, 106], lean: 38, foot: [98, 134], arm: [88, 92] } },
  },
  {
    id: "leg_swings", name: "Leg swings", amount: "10 each leg", cue: "Hold on to something and swing one leg, front to back",
    muscle: "legs", suits: ["lower"], loads: ["hip"],
    move: { view: "side", from: { ...STAND, foot: [76, 128], foot2: [98, 134], arm: [14, 30] }, to: { ...STAND, foot: [128, 125], foot2: [98, 134], arm: [14, 30] } },
  },
  {
    id: "hip_hinge", name: "Hip hinges", amount: "10 slow reps", cue: "No weight. Push your hips back, back straight, then stand",
    muscle: "back", suits: ["upper", "lower"], loads: ["lower_back"],
    move: { view: "side", from: { ...STAND, arm: [4, 10] }, to: { hip: [84, 82], lean: 52, foot: [98, 134], arm: [4, 10] } },
  },
];

export const warmupById = (id: string) => WARMUPS.find((w) => w.id === id) ?? null;

/** The moves for a workout with these exercises, or a mix for an empty one. */
export function warmupFor(exerciseIds: readonly string[], injuries: readonly BodyArea[]): WarmupMove[] {
  const muscles = exerciseIds.map((id) => exerciseById(id).muscleGroup);
  const lower = muscles.includes("legs") || muscles.includes("cardio");
  const upper = muscles.some((m) => m !== "legs" && m !== "core" && m !== "cardio");
  const any = lower === upper;
  return WARMUPS.filter((w) => (any || w.suits.includes(lower ? "lower" : "upper")) && !w.loads.some((a) => injuries.includes(a))).slice(0, 5);
}
