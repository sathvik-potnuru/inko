/**
 * Weekly plans anyone can start from, beside uploading their own. Reps are
 * targets and weights are left empty, like the sample routines. They're common
 * ways to split a week, not coaching. Choosing one uses no Sarvam credits.
 */
import { exerciseById, exerciseKind } from "./exercises";
import { newId } from "./id";
import type { Plan } from "./plan";
import type { PlannedSet } from "./types";

/** For exercises held for time, the reps are seconds. */
type Line = [exerciseId: string, sets: number, reps: number];
/** 0 is Monday. */
type Day = { weekday: number; label: string; lines: Line[] };

export interface ReadyPlan {
  id: string;
  title: string;
  /** Who it suits, in a few words. */
  suits: string;
  /** The exercise on its poster. A different one for each plan. */
  figure: string;
  days: Day[];
}

const push: Line[] = [["flat_barbell_bench", 3, 8], ["overhead_press", 3, 8], ["incline_dumbbell_press", 3, 10], ["lateral_raise", 3, 12], ["triceps_pushdown", 3, 12]];
const pull: Line[] = [["deadlift", 3, 5], ["lat_pulldown", 3, 10], ["barbell_row", 3, 8], ["face_pull", 3, 15], ["barbell_curl", 3, 10]];
const legs: Line[] = [["back_squat", 3, 8], ["romanian_deadlift", 3, 10], ["leg_press", 3, 10], ["leg_curl", 3, 12], ["calf_raise", 3, 15]];

export const READY_PLANS: ReadyPlan[] = [
  {
    id: "ppl",
    title: "Push Pull Legs",
    suits: "You train almost every day",
    figure: "deadlift",
    days: [
      { weekday: 0, label: "Push", lines: push },
      { weekday: 1, label: "Pull", lines: pull },
      { weekday: 2, label: "Legs", lines: legs },
      { weekday: 3, label: "Push", lines: [["incline_barbell_bench", 3, 8], ["dumbbell_shoulder_press", 3, 10], ["chest_fly", 3, 12], ["lateral_raise", 3, 15], ["overhead_triceps_extension", 3, 12]] },
      { weekday: 4, label: "Pull", lines: [["pull_up", 3, 6], ["seated_cable_row", 3, 10], ["dumbbell_row", 3, 10], ["rear_delt_fly", 3, 15], ["hammer_curl", 3, 12]] },
      { weekday: 5, label: "Legs", lines: [["front_squat", 3, 8], ["hip_thrust", 3, 10], ["bulgarian_split_squat", 3, 10], ["leg_extension", 3, 12], ["seated_calf_raise", 3, 15]] },
    ],
  },
  {
    id: "full_body",
    title: "Full body",
    suits: "Three days, everything each time",
    figure: "back_squat",
    days: [
      { weekday: 0, label: "Day A", lines: [["back_squat", 3, 8], ["flat_barbell_bench", 3, 8], ["barbell_row", 3, 8], ["plank", 3, 30]] },
      { weekday: 2, label: "Day B", lines: [["romanian_deadlift", 3, 8], ["overhead_press", 3, 8], ["lat_pulldown", 3, 10], ["hanging_leg_raise", 3, 10]] },
      { weekday: 4, label: "Day C", lines: [["leg_press", 3, 10], ["incline_dumbbell_press", 3, 10], ["seated_cable_row", 3, 10], ["dumbbell_curl", 3, 12]] },
    ],
  },
  {
    id: "body_part",
    title: "One muscle a day",
    suits: "The classic five-day split",
    figure: "barbell_curl",
    days: [
      { weekday: 0, label: "Chest", lines: [["flat_barbell_bench", 4, 8], ["incline_dumbbell_press", 3, 10], ["chest_fly", 3, 12], ["dip", 3, 8]] },
      { weekday: 1, label: "Back", lines: [["pull_up", 4, 6], ["barbell_row", 4, 8], ["seated_cable_row", 3, 10], ["back_extension", 3, 12]] },
      { weekday: 2, label: "Shoulders", lines: [["overhead_press", 4, 8], ["lateral_raise", 4, 12], ["rear_delt_fly", 3, 15], ["shrug", 3, 12]] },
      { weekday: 3, label: "Legs", lines: [["back_squat", 4, 8], ["leg_press", 3, 10], ["leg_curl", 3, 12], ["calf_raise", 4, 15]] },
      { weekday: 4, label: "Arms", lines: [["barbell_curl", 3, 10], ["triceps_pushdown", 3, 12], ["hammer_curl", 3, 12], ["skull_crusher", 3, 10]] },
    ],
  },
  {
    id: "no_gym",
    title: "No gym needed",
    suits: "At home, with a bar or a sturdy table",
    figure: "push_up",
    days: [
      { weekday: 0, label: "Push", lines: [["push_up", 4, 10], ["pike_push_up", 3, 8], ["bench_dip", 3, 10], ["plank", 3, 30]] },
      { weekday: 2, label: "Legs", lines: [["bodyweight_squat", 4, 15], ["lunge", 3, 10], ["glute_bridge", 3, 15], ["wall_sit", 3, 30]] },
      { weekday: 4, label: "Pull", lines: [["inverted_row", 4, 8], ["pull_up", 3, 5], ["leg_raise", 3, 10], ["mountain_climber", 3, 20]] },
    ],
  },
  {
    id: "upper_lower",
    title: "Upper Lower",
    suits: "Four days, two of them for legs",
    figure: "overhead_press",
    days: [
      { weekday: 0, label: "Upper", lines: [["flat_barbell_bench", 3, 8], ["barbell_row", 3, 8], ["dumbbell_shoulder_press", 3, 10], ["lat_pulldown", 3, 10], ["dumbbell_curl", 3, 12]] },
      { weekday: 1, label: "Lower", lines: legs },
      { weekday: 3, label: "Upper", lines: [["incline_dumbbell_press", 3, 10], ["pull_up", 3, 6], ["lateral_raise", 3, 12], ["seated_cable_row", 3, 10], ["triceps_pushdown", 3, 12]] },
      { weekday: 4, label: "Lower", lines: [["deadlift", 3, 5], ["bulgarian_split_squat", 3, 10], ["leg_extension", 3, 12], ["hip_thrust", 3, 10], ["seated_calf_raise", 3, 15]] },
    ],
  },
  {
    id: "machines",
    title: "First month",
    suits: "New to the gym? Mostly machines",
    figure: "lat_pulldown",
    days: [
      { weekday: 0, label: "Day A", lines: [["leg_press", 3, 12], ["machine_chest_press", 3, 12], ["lat_pulldown", 3, 12], ["plank", 3, 20]] },
      { weekday: 2, label: "Day B", lines: [["leg_curl", 3, 12], ["machine_shoulder_press", 3, 12], ["seated_machine_row", 3, 12], ["cable_crunch", 3, 12]] },
      { weekday: 4, label: "Day C", lines: [["leg_extension", 3, 12], ["pec_deck", 3, 12], ["seated_cable_row", 3, 12], ["machine_biceps_curl", 3, 12]] },
    ],
  },
];

/** The muscles a day trains, the most used first. */
export function musclesOf(day: Day): string[] {
  const sets = new Map<string, number>();
  for (const [id, n] of day.lines) {
    const muscle = exerciseById(id).muscleGroup;
    sets.set(muscle, (sets.get(muscle) ?? 0) + n);
  }
  return [...sets].sort((a, b) => b[1] - a[1]).map(([muscle]) => muscle);
}

/** Turns it into a plan to look through, the same kind an uploaded page becomes. */
export function planFromReady({ title, days }: ReadyPlan): Plan {
  return {
    id: newId(),
    title,
    days: days.map(({ weekday, label, lines }) => ({
      id: newId(),
      label,
      week: null,
      weekday,
      workoutId: null,
      exercises: lines.map(([exerciseId, sets, reps]) => {
        const timed = exerciseKind(exerciseId) === "duration";
        return {
          id: newId(),
          written: "",
          exerciseId,
          sets: Array.from({ length: sets }, (): PlannedSet => ({ type: "normal", weightKg: null, reps: timed ? null : reps, seconds: timed ? reps : null })),
        };
      }),
    })),
  };
}

const content = (plan: Plan) => JSON.stringify([plan.title, plan.days.map((d) => [d.weekday, d.label, d.exercises.map((e) => [e.exerciseId, e.sets])])]);

/** True for a ready-made plan nobody has changed yet, so leaving it loses nothing. */
export const isUntouched = (plan: Plan) => READY_PLANS.some((r) => content(planFromReady(r)) === content(plan));

/** True if nothing in it was read from a page, so there is no page to compare it with. */
export const isReadyMade = (plan: Plan) => plan.days.every((d) => d.exercises.every((e) => !e.written));
