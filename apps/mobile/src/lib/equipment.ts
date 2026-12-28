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
  | "ball"
  | "machine"
  | "smith"
  | "kettlebell"
  | "ab_wheel"
  | "treadmill"
  | "bike";

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: "Barbell",
  dumbbell: "Dumbbell",
  ez_bar: "EZ bar",
  t_bar: "T-bar",
  cable: "Cable",
  leg_press: "Leg press",
  leg_machine: "Leg machine",
  pull_up_bar: "Pull-up bar",
  dip_bars: "Dip bars",
  mat: "Bodyweight",
  ball: "Medicine ball",
  machine: "Machine",
  smith: "Smith machine",
  kettlebell: "Kettlebell",
  ab_wheel: "Ab wheel",
  treadmill: "Treadmill",
  bike: "Exercise bike",
};

/** The usual equipment. Some exercises can be done with others too. */
const USES: Record<Equipment, readonly string[]> = {
  barbell: [
    "flat_barbell_bench", "incline_barbell_bench", "deadlift", "barbell_row", "back_squat", "front_squat", "romanian_deadlift",
    "hip_thrust", "overhead_press", "barbell_curl", "decline_barbell_bench", "rack_pull", "pendlay_row", "good_morning",
    "trap_bar_deadlift", "power_clean", "sumo_deadlift", "stiff_legged_deadlift", "upright_row", "push_press", "close_grip_bench",
    "reverse_curl", "wrist_curl",
  ],
  dumbbell: [
    "flat_dumbbell_press", "incline_dumbbell_press", "chest_fly", "dumbbell_row", "lunge", "dumbbell_shoulder_press",
    "lateral_raise", "front_raise", "rear_delt_fly", "shrug", "dumbbell_curl", "hammer_curl", "overhead_triceps_extension",
    "decline_dumbbell_press", "incline_dumbbell_fly", "dumbbell_pullover", "chest_supported_row", "bulgarian_split_squat",
    "goblet_squat", "step_up", "walking_lunge", "single_leg_romanian_deadlift", "arnold_press", "incline_dumbbell_curl",
    "concentration_curl", "triceps_kickback", "farmers_walk", "dumbbell_side_bend",
  ],
  ez_bar: [
    "preacher_curl", "skull_crusher", "ez_bar_curl",
  ],
  t_bar: [
    "t_bar_row", "landmine_press",
  ],
  cable: [
    "cable_crossover", "lat_pulldown", "seated_cable_row", "face_pull", "triceps_pushdown", "straight_arm_pulldown",
    "close_grip_lat_pulldown", "glute_kickback", "cable_pull_through", "cable_lateral_raise", "cable_curl", "cable_crunch",
    "cable_wood_chop", "pallof_press",
  ],
  leg_press: [
    "leg_press", "hack_squat",
  ],
  leg_machine: [
    "leg_extension", "leg_curl", "calf_raise", "hip_abduction", "hip_adduction", "seated_calf_raise",
  ],
  pull_up_bar: [
    "pull_up", "chin_up", "inverted_row", "muscle_up", "hanging_leg_raise",
  ],
  dip_bars: ["dip"],
  mat: [
    "push_up", "pike_push_up", "bench_dip", "bodyweight_squat", "glute_bridge", "wall_sit", "plank", "crunch", "leg_raise",
    "mountain_climber", "incline_push_up", "decline_push_up", "dand", "nordic_curl", "pistol_squat", "baithak", "box_jump",
    "burpee", "handstand_push_up", "close_grip_push_up", "sit_up", "side_plank", "bicycle_crunch", "dead_bug",
  ],
  ball: ["russian_twist"],
  machine: [
    "machine_chest_press", "pec_deck", "back_extension", "seated_machine_row", "machine_shoulder_press", "reverse_pec_deck",
    "machine_biceps_curl",
  ],
  smith: ["smith_bench", "smith_incline_bench", "smith_squat"],
  kettlebell: ["kettlebell_swing"],
  ab_wheel: ["ab_wheel"],
  treadmill: ["treadmill"],
  bike: ["cycling"],
};

const BY_EXERCISE = new Map(Object.entries(USES).flatMap(([kind, ids]) => ids.map((id) => [id, kind as Equipment] as const)));

/** Null for an id the app doesn't know. */
export function equipmentOf(exerciseId: string): Equipment | null {
  return BY_EXERCISE.get(exerciseId) ?? customExercise(exerciseId)?.equipment ?? null;
}
