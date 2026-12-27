/**
 * The three routines every new install starts with. Reps are targets; weights
 * are left empty, so the first workout uses whatever the person types and
 * later ones show last time's numbers.
 */
import { exerciseKind } from "./exercises";
import { newId } from "./id";
import type { Routine } from "./types";

type Plan = [exerciseId: string, sets: number, reps: number, restSeconds: number];

/** Rest between sets in the sample routines. */
export const SAMPLE_REST_SECONDS = 30;
const REST = SAMPLE_REST_SECONDS;

const PLANS: { name: string; notes: string; exercises: Plan[] }[] = [
  {
    name: "Push 1",
    notes: "Chest, shoulders and triceps.",
    exercises: [
      ["flat_barbell_bench", 3, 8, REST],
      ["overhead_press", 3, 8, REST],
      ["incline_dumbbell_press", 3, 10, REST],
      ["lateral_raise", 3, 12, REST],
      ["triceps_pushdown", 3, 12, REST],
    ],
  },
  {
    name: "Pull 1",
    notes: "Back and biceps.",
    exercises: [
      ["deadlift", 3, 5, REST],
      ["lat_pulldown", 3, 10, REST],
      ["barbell_row", 3, 8, REST],
      ["face_pull", 3, 15, REST],
      ["barbell_curl", 3, 10, REST],
    ],
  },
  {
    name: "Legs",
    notes: "Quads, hamstrings and calves.",
    exercises: [
      ["back_squat", 3, 8, REST],
      ["romanian_deadlift", 3, 10, REST],
      ["leg_press", 3, 10, REST],
      ["leg_curl", 3, 12, REST],
      ["calf_raise", 3, 15, REST],
    ],
  },
];

/** Offered on Train, and added only when asked for. No gym needed except something to hang from. */
const CALISTHENICS: (typeof PLANS)[number] = {
  name: "Calisthenics",
  notes: "Whole body, with only your own weight.",
  exercises: [
    ["push_up", 3, 10, 60],
    ["pull_up", 3, 5, 60],
    ["bodyweight_squat", 3, 15, 60],
    ["bench_dip", 3, 10, 60],
    ["inverted_row", 3, 8, 60],
    ["glute_bridge", 3, 15, 60],
    ["plank", 3, 30, 60],
  ],
};
export const CALISTHENICS_NAME = CALISTHENICS.name;

export const sampleRoutines = (): Routine[] => PLANS.map(build);
export const calisthenicsRoutine = (): Routine => build(CALISTHENICS);

/** For exercises held for time, the plan's reps are seconds. */
function build(plan: (typeof PLANS)[number]): Routine {
  return {
    id: newId(),
    name: plan.name,
    notes: plan.notes,
    createdAt: new Date().toISOString(),
    exercises: plan.exercises.map(([exerciseId, sets, reps, restSeconds]) => ({
      id: newId(),
      exerciseId,
      restSeconds,
      notes: "",
      sets: Array.from({ length: sets }, () => {
        const timed = exerciseKind(exerciseId) === "duration";
        return { type: "normal" as const, weightKg: null, reps: timed ? null : reps, seconds: timed ? reps : null };
      }),
    })),
  };
}

/**
 * Installs from before 26 Dec had longer rests in the samples. Returns the
 * sample routines that still match their plan with the rest set to 30 s;
 * routines the person has changed are left alone.
 */
export function samplesWithShortRest(routines: Routine[]): Routine[] {
  return routines.flatMap((r) => {
    const plan = PLANS.find((p) => p.name === r.name);
    if (!plan) return [];
    const same =
      r.exercises.length === plan.exercises.length && r.exercises.every((e, i) => e.exerciseId === plan.exercises[i]![0]);
    if (!same || r.exercises.every((e) => e.restSeconds === REST)) return [];
    return [{ ...r, exercises: r.exercises.map((e) => ({ ...e, restSeconds: REST })) }];
  });
}
