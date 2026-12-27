export type MuscleGroup = "chest" | "back" | "legs" | "shoulders" | "arms" | "core";

/**
 * How a set of this exercise is measured. Most use weight and reps, some only
 * reps (push-ups), and a few only time (plank). Missing means weight_reps.
 */
export type ExerciseKind = "weight_reps" | "reps" | "duration";

export interface Exercise {
  /** Never change an id once sets are saved against it. */
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  /** Other things people call it. A plain word maps to the common version. */
  aliases: readonly string[];
  kind?: ExerciseKind;
  /** Often done with no added weight, so a set can be saved without one. */
  bodyweight?: boolean;
}

/**
 * Inko's built-in exercises.
 *
 * One list has several jobs: hints for speech recognition now, and later the
 * choices 105B can pick from and the starting rows of the database.
 */
export const EXERCISES: readonly Exercise[] = [
  { id: "flat_barbell_bench", name: "Flat barbell bench", muscleGroup: "chest", aliases: ["bench", "bench press", "chest press"] },
  { id: "incline_barbell_bench", name: "Incline barbell bench", muscleGroup: "chest", aliases: ["incline bench"] },
  { id: "flat_dumbbell_press", name: "Flat dumbbell press", muscleGroup: "chest", aliases: ["dumbbell press"] },
  { id: "incline_dumbbell_press", name: "Incline dumbbell press", muscleGroup: "chest", aliases: [] },
  { id: "chest_fly", name: "Chest fly", muscleGroup: "chest", aliases: ["fly"] },
  { id: "cable_crossover", name: "Cable crossover", muscleGroup: "chest", aliases: ["crossover"] },
  { id: "push_up", name: "Push-up", muscleGroup: "chest", aliases: ["pushups"], kind: "reps" },
  { id: "dip", name: "Dip", muscleGroup: "chest", aliases: ["dips"], bodyweight: true },
  { id: "deadlift", name: "Deadlift", muscleGroup: "back", aliases: [] },
  { id: "barbell_row", name: "Barbell row", muscleGroup: "back", aliases: ["bent over row"] },
  { id: "dumbbell_row", name: "Dumbbell row", muscleGroup: "back", aliases: [] },
  { id: "lat_pulldown", name: "Lat pulldown", muscleGroup: "back", aliases: ["pulldown"] },
  { id: "pull_up", name: "Pull-up", muscleGroup: "back", aliases: ["pullups"], bodyweight: true },
  { id: "chin_up", name: "Chin-up", muscleGroup: "back", aliases: ["chinups"], bodyweight: true },
  { id: "inverted_row", name: "Inverted row", muscleGroup: "back", aliases: ["australian pull up", "bodyweight row"], kind: "reps" },
  { id: "seated_cable_row", name: "Seated cable row", muscleGroup: "back", aliases: ["cable row"] },
  { id: "t_bar_row", name: "T-bar row", muscleGroup: "back", aliases: [] },
  { id: "back_squat", name: "Back squat", muscleGroup: "legs", aliases: ["squat", "squats"] },
  { id: "front_squat", name: "Front squat", muscleGroup: "legs", aliases: [] },
  { id: "leg_press", name: "Leg press", muscleGroup: "legs", aliases: [] },
  { id: "lunge", name: "Lunge", muscleGroup: "legs", aliases: ["lunges"] },
  { id: "romanian_deadlift", name: "Romanian deadlift", muscleGroup: "legs", aliases: ["RDL"] },
  { id: "leg_extension", name: "Leg extension", muscleGroup: "legs", aliases: [] },
  { id: "leg_curl", name: "Leg curl", muscleGroup: "legs", aliases: [] },
  { id: "calf_raise", name: "Calf raise", muscleGroup: "legs", aliases: ["calves"] },
  { id: "hip_thrust", name: "Hip thrust", muscleGroup: "legs", aliases: [] },
  { id: "bodyweight_squat", name: "Bodyweight squat", muscleGroup: "legs", aliases: ["air squat"], kind: "reps" },
  { id: "glute_bridge", name: "Glute bridge", muscleGroup: "legs", aliases: [], kind: "reps" },
  { id: "wall_sit", name: "Wall sit", muscleGroup: "legs", aliases: [], kind: "duration" },
  { id: "overhead_press", name: "Overhead press", muscleGroup: "shoulders", aliases: ["OHP", "military press"] },
  { id: "dumbbell_shoulder_press", name: "Dumbbell shoulder press", muscleGroup: "shoulders", aliases: ["shoulder press"] },
  { id: "lateral_raise", name: "Lateral raise", muscleGroup: "shoulders", aliases: ["side raise"] },
  { id: "front_raise", name: "Front raise", muscleGroup: "shoulders", aliases: [] },
  { id: "rear_delt_fly", name: "Rear delt fly", muscleGroup: "shoulders", aliases: [] },
  { id: "face_pull", name: "Face pull", muscleGroup: "shoulders", aliases: [] },
  { id: "shrug", name: "Shrug", muscleGroup: "shoulders", aliases: ["shrugs"] },
  { id: "pike_push_up", name: "Pike push-up", muscleGroup: "shoulders", aliases: ["pike pushups"], kind: "reps" },
  { id: "barbell_curl", name: "Barbell curl", muscleGroup: "arms", aliases: [] },
  { id: "dumbbell_curl", name: "Dumbbell curl", muscleGroup: "arms", aliases: ["bicep curl"] },
  { id: "hammer_curl", name: "Hammer curl", muscleGroup: "arms", aliases: [] },
  { id: "preacher_curl", name: "Preacher curl", muscleGroup: "arms", aliases: [] },
  { id: "triceps_pushdown", name: "Triceps pushdown", muscleGroup: "arms", aliases: ["pushdown"] },
  { id: "overhead_triceps_extension", name: "Overhead triceps extension", muscleGroup: "arms", aliases: [] },
  { id: "skull_crusher", name: "Skull crusher", muscleGroup: "arms", aliases: [] },
  { id: "bench_dip", name: "Bench dip", muscleGroup: "arms", aliases: ["bench dips"], kind: "reps" },
  { id: "plank", name: "Plank", muscleGroup: "core", aliases: [], kind: "duration" },
  { id: "crunch", name: "Crunch", muscleGroup: "core", aliases: ["crunches"], kind: "reps" },
  { id: "leg_raise", name: "Leg raise", muscleGroup: "core", aliases: [], kind: "reps" },
  { id: "russian_twist", name: "Russian twist", muscleGroup: "core", aliases: [], kind: "reps" },
  { id: "mountain_climber", name: "Mountain climber", muscleGroup: "core", aliases: ["mountain climbers"], kind: "reps" },
];
