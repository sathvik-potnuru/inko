/**
 * How to use each piece in the gym on Train and what it's good for. General
 * guidance, not coaching.
 */
import type { StationId } from "./gymFloor";

export interface Guide {
  /** The exercise the figure shows. */
  demo: string;
  use: readonly string[];
  goodFor: readonly string[];
}

export const GUIDES: Readonly<Record<StationId, Guide>> = {
  rack: {
    demo: "back_squat",
    use: [
      "Set the hooks just below shoulder height, and the safety bars just under your lowest point.",
      "Load the same weight on both sides and close the collars.",
      "Try one light set with the empty bar, usually 20 kg, before adding plates.",
    ],
    goodFor: ["Building strength with many muscles at once", "Adding weight in small, steady steps", "Squats, presses, rows and deadlifts with one bar"],
  },
  dumbbells: {
    demo: "dumbbell_curl",
    use: [
      "Pick a pair you can lift for every rep without swinging.",
      "Bend your knees to pick them up, and keep them close to your body.",
      "Lower slower than you lift, then put them back on the rack.",
    ],
    goodFor: ["Each side works on its own, so the weaker one can't hide", "A natural path for your wrists and shoulders", "Learning a movement before using a barbell"],
  },
  cable: {
    demo: "triceps_pushdown",
    use: [
      "Move the pulley to the height you need and clip on a handle.",
      "Push the pin all the way into the weight you want.",
      "Stand steady, pull smoothly, and don't let the weights slam down.",
    ],
    goodFor: ["Steady resistance through the whole movement", "Aiming at one muscle, like triceps or upper back", "Changing the weight quickly between sets"],
  },
  legs: {
    demo: "leg_press",
    use: [
      "Adjust the seat so the joint you're bending lines up with the machine's. On the leg press, start with your knees at about 90°.",
      "Keep your back and hips against the pad.",
      "Move slowly, and don't lock your knees or elbows hard at the end.",
    ],
    goodFor: ["Training hard without balancing a bar", "Working one muscle on its own, like thighs or chest", "A simple start if you're new to the gym"],
  },
  bars: {
    demo: "pull_up",
    use: [
      "Take a firm grip, a little wider than your shoulders for pull-ups.",
      "Tighten your stomach so you don't swing.",
      "Too hard? Use a band or the assisted machine, or lower yourself slowly.",
    ],
    goodFor: ["Back, chest and arm strength with only your body", "A stronger grip", "Easy to see progress: one more rep"],
  },
  mat: {
    demo: "push_up",
    use: [
      "Lay the mat flat, with room to stretch out.",
      "Keep your back in a straight line and breathe through every rep.",
      "Start with your body only. Add the ball when that feels easy.",
    ],
    goodFor: ["A stronger core, which helps every other lift", "Training at home or when the gym is full", "Warming up and stretching"],
  },
};
