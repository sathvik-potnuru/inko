/**
 * The demo's made-up person: 8 weeks of workouts, body weight and food, always
 * ending just before today. Only workouts and days are made up. Every total,
 * record and streak is worked out by the same code as for real people, so two
 * screens can't disagree.
 *
 * Nothing is random: the same day always gives the same numbers, so tests and
 * videos can count on them.
 */
import { INITIAL, type StoreData } from "../store";
import { emptyDay, dayFrom } from "./dayLog";
import { newId } from "./id";
import { sampleRoutines } from "./sampleRoutines";
import { dayKey, weekStart } from "./stats";
import type { DayLog, Routine, Workout } from "./types";

const WEEKS = 8;
/** Monday, Wednesday and Friday. */
const TRAINING_DAYS = [0, 2, 4];
/** One week, counted back from this one, was busy: a day was missed and the weights were lighter. */
const BUSY_WEEK = 5;

/**
 * Weight in the first and last workout, and the smallest step between two weights,
 * in kg. The big lifts climb and the small ones stay, or almost every set would be a record.
 */
const WEIGHTS: Record<string, [from: number, to: number, step: number]> = {
  flat_barbell_bench: [52.5, 62.5, 2.5],
  overhead_press: [32.5, 37.5, 2.5],
  incline_dumbbell_press: [16, 18, 2],
  lateral_raise: [7, 7, 1],
  triceps_pushdown: [25, 25, 2.5],
  deadlift: [90, 105, 5],
  lat_pulldown: [47.5, 52.5, 2.5],
  barbell_row: [47.5, 52.5, 2.5],
  face_pull: [15, 15, 2.5],
  barbell_curl: [27.5, 27.5, 2.5],
  back_squat: [70, 85, 5],
  romanian_deadlift: [65, 65, 5],
  leg_press: [130, 145, 5],
  leg_curl: [35, 35, 2.5],
  calf_raise: [60, 60, 5],
};

const toStep = (kg: number, step: number) => Math.round(kg / step) * step;

/** @param part how far through the 8 weeks this workout is, from 0 to 1 */
function weightAt(exerciseId: string, part: number, busy: boolean): number {
  const [from, to, step] = WEIGHTS[exerciseId]!;
  return toStep((from + (to - from) * part) * (busy ? 0.9 : 1), step);
}

/** The evenings someone trained, oldest first. Today is left free, so there is something to do. */
function evenings(now: Date): { at: Date; busy: boolean }[] {
  const today = dayKey(now);
  const thisMonday = weekStart(now);
  const found: { at: Date; busy: boolean }[] = [];
  for (let back = WEEKS; back >= 0; back--) {
    const busy = back === BUSY_WEEK;
    for (const day of busy ? TRAINING_DAYS.slice(0, 2) : TRAINING_DAYS) {
      const at = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - back * 7 + day, 18, 30);
      if (dayKey(at) < today) found.push({ at, busy });
    }
  }
  return found;
}

function workout(routine: Routine, at: Date, minutes: number, part: number, before: number | null, busy: boolean): Workout {
  const exercises = routine.exercises.map((e) => {
    const weightKg = weightAt(e.exerciseId, part, busy);
    // The first time at a heavier weight, the last sets fall a little short.
    const heavier = before !== null && weightKg > weightAt(e.exerciseId, before, false);
    return {
      id: newId(),
      exerciseId: e.exerciseId,
      restSeconds: e.restSeconds,
      notes: "",
      sets: e.sets.map((s, i) => ({
        id: newId(),
        type: s.type,
        weightKg,
        reps: s.reps === null ? null : s.reps - (heavier ? i : 0),
        seconds: s.seconds,
        done: true,
        goal: { weightKg: s.weightKg, reps: s.reps, seconds: s.seconds },
      })),
    };
  });
  return {
    id: newId(),
    name: routine.name,
    routineId: routine.id,
    startedAt: at.toISOString(),
    endedAt: new Date(at.getTime() + minutes * 60_000).toISOString(),
    notes: "",
    exercises,
    goalSets: exercises.reduce((n, e) => n + e.sets.length, 0),
  };
}

function trainedWorkouts(routines: Routine[], now: Date): Workout[] {
  const days = evenings(now);
  // Counted from the last workout back, so the first routine is always the one that rested longest.
  const turn = (i: number) => (((i - days.length) % routines.length) + routines.length) % routines.length;
  const times = routines.map((_, r) => days.filter((_, i) => turn(i) === r).length);
  const soFar = routines.map(() => 0);
  return days
    .map(({ at, busy }, i) => {
      const r = turn(i);
      const n = soFar[r]!++;
      const last = Math.max(1, times[r]! - 1);
      return workout(routines[r]!, at, 46 + ((i * 7) % 15), n / last, n > 0 ? (n - 1) / last : null, busy);
    })
    .reverse();
}

/** Body weight twice a week, and food for the last few days. */
function writtenDays(now: Date): DayLog[] {
  const today = dayKey(now);
  const days: DayLog[] = [];
  for (let back = 0; back <= WEEKS * 7; back++) {
    const day = emptyDay(dayFrom(today, -back));
    if (back % 7 === 1 || back % 7 === 4) day.weightKg = Math.round((73.2 - back * 0.03 + (back % 3) * 0.1) * 10) / 10;
    if (back === 0) Object.assign(day, { energyKcal: 640, proteinG: 34, waterMl: 750 });
    else if (back <= 6) Object.assign(day, { energyKcal: 2150 + ((back * 130) % 340), proteinG: 96 + ((back * 11) % 27), waterMl: 2000 + (back % 3) * 250 });
    if (day.weightKg !== null || day.energyKcal !== null) days.push(day);
  }
  return days;
}

/**
 * Push 1 opens with a heavier set of 5. That's the set the guide asks people to say, so its goal
 * should fit. Only for the next workout: the ones already done keep their 8s.
 */
function withTopSet(routine: Routine): Routine {
  const [first, ...rest] = routine.exercises;
  if (routine.name !== "Push 1" || !first) return routine;
  return { ...routine, exercises: [{ ...first, sets: first.sets.map((set, i) => (i === 0 ? { ...set, reps: 5 } : set)) }, ...rest] };
}

/** Everything the store holds for the demo. */
export function sampleGym(now = new Date()): StoreData {
  const routines = sampleRoutines();
  return {
    ...INITIAL,
    profile: { name: "Arjun", weeklyGoal: TRAINING_DAYS.length, unit: "kg", defaultRestSeconds: 90 },
    routines: routines.map(withTopSet),
    workouts: trainedWorkouts(routines, now),
    days: writtenDays(now),
    proteinGoal: 110,
  };
}
