/**
 * Injuries the person has told Inko about, and which exercises load that part
 * of the body.
 *
 * These are plain gym rules, not medical advice, so Inko warns and never blocks.
 * The saved list stays on this phone. It isn't copied to Supabase.
 */
import { EXERCISES, type Exercise } from "@inko/shared";
import { exerciseById } from "./exercises";

export const BODY_AREAS = ["shoulder", "elbow", "wrist", "neck", "lower_back", "hip", "knee", "ankle"] as const;
export type BodyArea = (typeof BODY_AREAS)[number];

export const AREA_LABEL: Record<BodyArea, string> = {
  shoulder: "Shoulder",
  elbow: "Elbow",
  wrist: "Wrist",
  neck: "Neck",
  lower_back: "Lower back",
  hip: "Hip",
  knee: "Knee",
  ankle: "Ankle",
};

/** Exercises that put a lot of load on each part. */
const LOADS: Record<BodyArea, readonly string[]> = {
  shoulder: [
    "flat_barbell_bench", "incline_barbell_bench", "flat_dumbbell_press", "incline_dumbbell_press", "chest_fly", "cable_crossover",
    "push_up", "pike_push_up", "dip", "bench_dip", "pull_up", "chin_up", "mountain_climber", "lat_pulldown", "back_squat",
    "overhead_press", "dumbbell_shoulder_press", "lateral_raise", "front_raise", "overhead_triceps_extension",
    "decline_barbell_bench", "decline_dumbbell_press", "machine_chest_press", "pec_deck", "incline_dumbbell_fly", "smith_bench",
    "smith_incline_bench", "incline_push_up", "decline_push_up", "dumbbell_pullover", "dand", "straight_arm_pulldown",
    "close_grip_lat_pulldown", "muscle_up", "power_clean", "smith_squat", "kettlebell_swing", "burpee", "arnold_press",
    "machine_shoulder_press", "upright_row", "cable_lateral_raise", "push_press", "landmine_press", "handstand_push_up",
    "close_grip_bench", "incline_dumbbell_curl", "close_grip_push_up", "hanging_leg_raise", "side_plank", "ab_wheel",
    "cable_wood_chop",
  ],
  elbow: [
    "dip", "bench_dip", "pull_up", "chin_up", "pike_push_up", "push_up", "barbell_curl", "preacher_curl", "triceps_pushdown",
    "overhead_triceps_extension", "skull_crusher", "decline_push_up", "dand", "muscle_up", "handstand_push_up", "close_grip_bench",
    "incline_dumbbell_curl", "concentration_curl", "cable_curl", "triceps_kickback", "reverse_curl", "ez_bar_curl",
    "machine_biceps_curl", "close_grip_push_up",
  ],
  wrist: [
    "flat_barbell_bench", "incline_barbell_bench", "push_up", "pike_push_up", "bench_dip", "mountain_climber", "dip", "front_squat",
    "overhead_press", "barbell_curl", "decline_barbell_bench", "smith_bench", "smith_incline_bench", "incline_push_up",
    "decline_push_up", "dand", "muscle_up", "power_clean", "burpee", "upright_row", "push_press", "handstand_push_up",
    "close_grip_bench", "reverse_curl", "wrist_curl", "close_grip_push_up", "farmers_walk", "ab_wheel",
  ],
  neck: [
    "pike_push_up", "back_squat", "overhead_press", "shrug", "crunch", "push_press", "handstand_push_up", "cable_crunch", "sit_up",
    "bicycle_crunch",
  ],
  lower_back: [
    "deadlift", "romanian_deadlift", "barbell_row", "t_bar_row", "back_squat", "front_squat", "overhead_press", "crunch",
    "leg_raise", "russian_twist", "dand", "back_extension", "rack_pull", "pendlay_row", "good_morning", "trap_bar_deadlift",
    "power_clean", "sumo_deadlift", "stiff_legged_deadlift", "smith_squat", "cable_pull_through", "single_leg_romanian_deadlift",
    "kettlebell_swing", "push_press", "farmers_walk", "cable_crunch", "sit_up", "ab_wheel", "bicycle_crunch", "cable_wood_chop",
    "dumbbell_side_bend",
  ],
  hip: [
    "deadlift", "romanian_deadlift", "back_squat", "front_squat", "leg_press", "lunge", "hip_thrust", "leg_raise",
    "bodyweight_squat", "mountain_climber", "rack_pull", "good_morning", "trap_bar_deadlift", "power_clean",
    "bulgarian_split_squat", "hack_squat", "goblet_squat", "sumo_deadlift", "stiff_legged_deadlift", "hip_abduction",
    "hip_adduction", "step_up", "smith_squat", "walking_lunge", "glute_kickback", "cable_pull_through",
    "single_leg_romanian_deadlift", "pistol_squat", "kettlebell_swing", "box_jump", "burpee", "hanging_leg_raise", "sit_up",
    "treadmill",
  ],
  knee: [
    "bodyweight_squat", "wall_sit", "back_squat", "front_squat", "leg_press", "lunge", "leg_extension", "trap_bar_deadlift",
    "power_clean", "bulgarian_split_squat", "hack_squat", "goblet_squat", "step_up", "smith_squat", "walking_lunge", "nordic_curl",
    "pistol_squat", "baithak", "box_jump", "burpee", "push_press", "treadmill", "cycling",
  ],
  ankle: [
    "bodyweight_squat", "back_squat", "front_squat", "lunge", "calf_raise", "bulgarian_split_squat", "hack_squat", "goblet_squat",
    "step_up", "seated_calf_raise", "smith_squat", "walking_lunge", "single_leg_romanian_deadlift", "pistol_squat", "baithak",
    "box_jump", "burpee", "treadmill",
  ],
};

/** The person's injured parts that this exercise loads. Empty means no warning. */
export function injuriesHit(exerciseId: string, injuries: readonly BodyArea[]): BodyArea[] {
  return injuries.filter((area) => LOADS[area].includes(exerciseId));
}

/** Up to two exercises for the same muscle that don't load an injured part. */
export function gentlerOptions(exerciseId: string, injuries: readonly BodyArea[]): Exercise[] {
  const { muscleGroup } = exerciseById(exerciseId);
  return EXERCISES.filter((e) => e.muscleGroup === muscleGroup && e.id !== exerciseId && injuriesHit(e.id, injuries).length === 0).slice(0, 2);
}

/** "shoulder", "shoulder and knee" */
export const areaList = (areas: readonly BodyArea[]) => areas.map((a) => AREA_LABEL[a].toLowerCase()).join(" and ");

/**
 * The words for a warning before these exercises are added.
 *
 * @returns null if none of them loads an injured part
 */
export function injuryWarning(exerciseIds: readonly string[], injuries: readonly BodyArea[]): { title: string; message: string } | null {
  const risky = [...new Set(exerciseIds)].filter((id) => injuriesHit(id, injuries).length > 0);
  if (risky.length === 0) return null;
  const areas = injuries.filter((a) => risky.some((id) => LOADS[a].includes(id)));
  const names = risky.map((id) => exerciseById(id).name).join(", ");
  const instead = [...new Set(risky.flatMap((id) => gentlerOptions(id, injuries).map((e) => e.name)))].slice(0, 3);
  return {
    title: `Careful with your ${areaList(areas)}`,
    message: [
      `${names} can load your injury.`,
      instead.length ? `Easier on it: ${instead.join(", ")}.` : "",
      "If you're not sure, ask your doctor or physio first.",
    ]
      .filter(Boolean)
      .join("\n\n"),
  };
}

const INJURY_WORDS = /injur|hurt|\bpain|sprain|\bdard\b|\bchot\b|चोट|दर्द|इंजरी|इंजुरी|నొప్పి|గాయ|దెబ్బ|ఇంజురీ/i;
/** "No pain now" must not add an injury. */
const NOT_ANY_MORE = /\b(no|not|isn't|doesn't|don't|without)\b[^,.]{0,20}(pain|hurt|injur|dard)|\b(healed|recovered|better|gone|fine)\b|ठीक (है|हो)|(दर्द|चोट|pain|injury) नहीं|తగ్గి|(నొప్పి|గాయం|pain|injury) లేదు/i;
/** These hold a body part's name but mean an exercise. */
const EXERCISE_NAMES = /shoulder press|back (squat|extension)s?|hip (thrust|abduction|adduction)s?/gi;
const AREA_WORDS: Record<BodyArea, RegExp> = {
  shoulder: /shoulder|कंध|कन्ध|शोल्डर|భుజ|షోల్డర్/i,
  elbow: /elbow|कोहनी|మోచే/i,
  wrist: /wrist|कलाई|మణికట్టు/i,
  neck: /\bneck\b|गर्दन|మెడ/i,
  lower_back: /\bback\b|कमर|पीठ|నడుము|వెన్ను/i,
  hip: /\bhips?\b|कूल्ह|తుంటి/i,
  knee: /\bknees?\b|घुटन|మోకా/i,
  ankle: /\bankles?\b|टखन|చీలమండ/i,
};

/** Finds "I have a shoulder injury" in what the person said, in English, Hindi or Telugu. */
export function injuriesMentioned(transcript: string): BodyArea[] {
  const text = transcript.replace(EXERCISE_NAMES, " ");
  if (!INJURY_WORDS.test(text) || NOT_ANY_MORE.test(text)) return [];
  return BODY_AREAS.filter((area) => AREA_WORDS[area].test(text));
}

/** Reads the saved list, leaving out anything this version doesn't know. */
export function parseInjuries(json: string | undefined): BodyArea[] {
  try {
    const saved: unknown = JSON.parse(json ?? "[]");
    return Array.isArray(saved) ? BODY_AREAS.filter((a) => saved.includes(a)) : [];
  } catch {
    return [];
  }
}
