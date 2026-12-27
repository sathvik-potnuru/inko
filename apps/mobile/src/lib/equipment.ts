import { customExercise } from "./exercises";

/** What each exercise is done with, for its icon (components/EquipmentIcon.tsx). */
export type Equipment =
  | "barbell"
  | "dumbbell"
  | "ez_bar"
  | "t_bar"
  | "cable"
  | "leg_press"
  | "leg_machine"
  | "pull_up_bar"
  | "dip_bars"
  | "mat"
  | "ball";

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: "Barbell",
  dumbbell: "Dumbbell",
  ez_bar: "EZ bar",
  t_bar: "T-bar",
  cable: "Cable",
  leg_press: "Leg press",
  leg_machine: "Machine",
  pull_up_bar: "Pull-up bar",
  dip_bars: "Dip bars",
  mat: "Bodyweight",
  ball: "Medicine ball",
};

/** The usual equipment. Some exercises can be done with others too. */
const USES: Record<Equipment, readonly string[]> = {
  barbell: [
    "flat_barbell_bench", "incline_barbell_bench", "deadlift", "barbell_row", "back_squat", "front_squat",
    "romanian_deadlift", "hip_thrust", "overhead_press", "barbell_curl",
  ],
  dumbbell: [
    "flat_dumbbell_press", "incline_dumbbell_press", "chest_fly", "dumbbell_row", "lunge", "dumbbell_shoulder_press",
    "lateral_raise", "front_raise", "rear_delt_fly", "shrug", "dumbbell_curl", "hammer_curl", "overhead_triceps_extension",
  ],
  ez_bar: ["preacher_curl", "skull_crusher"],
  t_bar: ["t_bar_row"],
  cable: ["cable_crossover", "lat_pulldown", "seated_cable_row", "face_pull", "triceps_pushdown"],
  leg_press: ["leg_press"],
  leg_machine: ["leg_extension", "leg_curl", "calf_raise"],
  pull_up_bar: ["pull_up", "chin_up", "inverted_row"],
  dip_bars: ["dip"],
  mat: [
    "push_up", "pike_push_up", "bench_dip", "bodyweight_squat", "glute_bridge", "wall_sit", "plank", "crunch", "leg_raise", "mountain_climber",
  ],
  ball: ["russian_twist"],
};

const BY_EXERCISE = new Map(Object.entries(USES).flatMap(([kind, ids]) => ids.map((id) => [id, kind as Equipment] as const)));

/** Null for an id the app doesn't know. */
export function equipmentOf(exerciseId: string): Equipment | null {
  return BY_EXERCISE.get(exerciseId) ?? customExercise(exerciseId)?.equipment ?? null;
}
