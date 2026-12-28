/** What to do with what Inko read from a photo or heard: totals, amounts, and a routine to check. */
import type { MealItem, PhotoErrorCode, ReportResult, RoutineResult } from "@inko/shared";
import type { DayField } from "./dayLog";
import { exerciseKind } from "./exercises";
import { newId } from "./id";
import type { Routine } from "./types";

export const TOPICS = ["meal", "report", "machine", "routine"] as const;
export type Topic = (typeof TOPICS)[number];

/** A food the person can take out, or have more or less of. */
export interface Food extends MealItem {
  id: string;
  /** 1 is as Inko read it. */
  times: number;
}
export const foodsFrom = (items: MealItem[]): Food[] => items.map((i) => ({ ...i, id: newId(), times: 1 }));

const MOST_TIMES = 5;
/** Half a portion at a time. Below half, it's taken out. */
export const changeFood = (foods: Food[], id: string, by: number): Food[] =>
  foods.flatMap((f) => (f.id !== id ? f : f.times + by <= 0 ? [] : { ...f, times: Math.min(MOST_TIMES, f.times + by) }));

export interface MealTotal {
  low: number;
  high: number;
  /** The middle of the range, to the nearest 10. More digits would look surer than it is. */
  kcal: number;
  protein: number;
}
export function mealTotal(foods: Food[]): MealTotal {
  const sum = (pick: (f: Food) => number) => foods.reduce((n, f) => n + pick(f) * f.times, 0);
  const [low, high] = [sum((f) => f.kcal_low), sum((f) => f.kcal_high)];
  const tens = (n: number) => Math.round(n / 10) * 10;
  return { low: tens(low), high: tens(high), kcal: tens((low + high) / 2), protein: Math.round(sum((f) => f.protein_g)) };
}

/** Only what the report printed. The rest of the day stays as it was. */
export function dayFromReport(r: ReportResult): Partial<Record<DayField, number>> {
  const found = { weightKg: r.weight_kg, waistCm: r.waist_cm, fatPercent: r.fat_percent, musclePercent: r.muscle_percent };
  return Object.fromEntries(Object.entries(found).filter(([, n]) => n !== null)) as Partial<Record<DayField, number>>;
}

/** Usual for a routine, when they didn't say how many. */
const USUAL_SETS = 3;

/** @returns a routine to look through before saving, and the exercises Inko didn't recognise */
export function routineFrom({ name, lines }: RoutineResult, restSeconds: number): { routine: Routine; unknown: string[] } {
  return {
    routine: {
      id: newId(),
      name,
      notes: "",
      createdAt: new Date().toISOString(),
      exercises: lines.flatMap((l) => {
        if (!l.exercise_id) return [];
        const timed = exerciseKind(l.exercise_id) === "duration";
        const set = { type: "normal" as const, weightKg: timed ? null : l.weight_kg, reps: timed ? null : l.reps, seconds: null };
        return { id: newId(), exerciseId: l.exercise_id, restSeconds, notes: "", sets: Array.from({ length: l.sets ?? USUAL_SETS }, () => ({ ...set })) };
      }),
    },
    unknown: lines.filter((l) => !l.exercise_id).map((l) => l.said),
  };
}

export type ScanProblem = PhotoErrorCode | "offline";
const NOTHING: Record<Topic, string> = {
  meal: "Inko found no food in that. Get the whole plate in the photo, or say what you ate.",
  report: "Inko found no weight or body numbers it could read. Hold the phone straight above the page, in good light.",
  machine: "Inko couldn't tell which machine that is. Stand back so the seat, handles and weights are all in the photo.",
  routine: 'Inko heard no exercises. Try "Push 2 with bench press 4 sets of 8, dips and lateral raise".',
};
export function problemText(code: ScanProblem, topic: Topic): string {
  switch (code) {
    case "not_found":
      return NOTHING[topic];
    case "bad_file":
      return "Inko couldn't open that file. Use a JPEG or PNG photo.";
    case "too_long":
      return "That's too long or too big. Try a shorter one.";
    case "no_speech":
      return "Inko heard nothing. Try again a little closer to the microphone.";
    case "daily_limit":
      return "Today's limit is reached. You can still enter it by hand.";
    case "login_required":
      return "Sign in again in Me, then try once more.";
    case "offline":
      return "Inko's server couldn't be reached. Check your internet and try again.";
    case "voice_unavailable":
      return "This isn't working right now. You can still enter it by hand.";
    case "sarvam_busy":
      return "It took too long. Try again in a minute.";
    default:
      return "Inko couldn't make sense of that. Try another photo, or say it differently.";
  }
}
