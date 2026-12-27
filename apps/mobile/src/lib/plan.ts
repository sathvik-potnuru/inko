/**
 * A workout plan read from a photo or PDF: today's goals, or a roadmap of
 * several days or weeks. The person checks it before it's used. It stays on
 * this phone.
 */
import type { PlanResult } from "@inko/shared";
import { exerciseKind } from "./exercises";
import { newId } from "./id";
import { dayKey } from "./stats";
import type { PlannedSet, Workout } from "./types";

export interface PlanExercise {
  id: string;
  /** The line as it's written on the page. */
  written: string;
  /** Null until the person chooses one, when Inko wasn't sure. */
  exerciseId: string | null;
  sets: PlannedSet[];
}

export interface PlanDay {
  id: string;
  label: string;
  week: number | null;
  /** 0 is Monday. */
  weekday: number | null;
  exercises: PlanExercise[];
  /** The last workout started from this day. */
  workoutId: string | null;
}

export interface Plan {
  id: string;
  title: string;
  days: PlanDay[];
}

const WEEKDAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Turns the server's answer into a plan to check. Lines of the same exercise in a row become its sets. */
export function planFrom({ title, days }: PlanResult): Plan {
  return {
    id: newId(),
    title: title || (days.length > 1 ? "Your roadmap" : "Today's goals"),
    days: days.map(({ label, week, weekday, lines }) => {
      const exercises: PlanExercise[] = [];
      for (const l of lines) {
        const sets = Array.from({ length: l.sets }, (): PlannedSet => ({ type: "normal", weightKg: l.weight_kg, reps: l.reps, seconds: l.seconds }));
        const before = exercises.at(-1);
        if (before && l.exercise_id && before.exerciseId === l.exercise_id) {
          before.sets.push(...sets);
          if (l.written && !before.written.includes(l.written)) before.written = [before.written, l.written].filter(Boolean).join(" · ");
        } else {
          exercises.push({ id: newId(), written: l.written, exerciseId: l.exercise_id, sets });
        }
      }
      return { id: newId(), label, week, weekday, exercises, workoutId: null };
    }),
  };
}

/** "Week 2 · Monday · Push", with only the parts the plan has. */
export function dayTitle(day: PlanDay, plan: Plan, withWeek = true): string {
  const weekday = day.weekday === null ? "" : WEEKDAYS[day.weekday]!;
  const label = day.label.toLowerCase() === weekday.toLowerCase() ? "" : day.label;
  const parts = [weekday, label].filter(Boolean).join(" · ") || (plan.days.length > 1 ? `Day ${plan.days.indexOf(day) + 1}` : "Today's goals");
  return withWeek && day.week !== null && weeksOf(plan).length > 1 ? `Week ${day.week} · ${parts}` : parts;
}

/** The week numbers in the plan, in order. Empty if it has none. */
export const weeksOf = (plan: Plan) => [...new Set(plan.days.flatMap((d) => d.week ?? []))].sort((a, b) => a - b);

/** Sets a line's exercise, and the same for that line in other days and weeks, so a long roadmap asks once. */
export function chooseExercise(plan: Plan, lineId: string, exerciseId: string): Plan {
  const line = plan.days.flatMap((d) => d.exercises).find((e) => e.id === lineId);
  if (!line) return plan;
  // The name without its numbers, because those often grow from week to week.
  const name = (e: PlanExercise) => e.written.toLowerCase().replace(/\d.*$/, "").trim();
  const same = (e: PlanExercise) => e.id === lineId || (name(e) !== "" && name(e) === name(line) && e.exerciseId === line.exerciseId);
  return { ...plan, days: plan.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => (same(e) ? { ...e, exerciseId } : e)) })) };
}

export const unclearIn = (day: PlanDay) => day.exercises.filter((e) => e.exerciseId === null).length;

/** The exercises that can be done, with only the numbers that exercise is measured in. */
export function readyExercises(day: PlanDay): { exerciseId: string; sets: PlannedSet[] }[] {
  return day.exercises.flatMap(({ exerciseId, sets }) => {
    if (!exerciseId) return [];
    const kind = exerciseKind(exerciseId);
    return {
      exerciseId,
      sets: sets.map((s) => ({
        ...s,
        weightKg: kind === "weight_reps" ? s.weightKg : null,
        reps: kind === "duration" ? null : s.reps,
        seconds: kind === "duration" ? s.seconds : null,
      })),
    };
  });
}

export interface TodaysDay {
  day: PlanDay;
  /** "next" is a day that isn't for today, such as Friday's on a Wednesday. */
  when: "today" | "done" | "next";
}

/**
 * The day to show on Train. A plan with days of the week follows them. Any other
 * goes in order, and one without weeks starts again after the last day.
 *
 * @returns null if every day is done
 */
export function todaysDay(plan: Plan, workouts: readonly Workout[], now = new Date()): TodaysDay | null {
  const today = dayKey(now);
  const startedAt = new Map(workouts.map((w) => [w.id, w.startedAt]));
  const doneAt = (d: PlanDay) => (d.workoutId && startedAt.get(d.workoutId)) || null;
  const doneToday = plan.days.find((d) => {
    const at = doneAt(d);
    return at !== null && dayKey(at) === today;
  });
  if (doneToday) return { day: doneToday, when: "done" };

  // Once through, or again and again?
  const repeats = plan.days.length > 1 && weeksOf(plan).length < 2;
  const left = repeats ? plan.days : plan.days.filter((d) => !doneAt(d));

  const weekdayNow = (new Date(`${today}T12:00:00`).getDay() + 6) % 7;
  if (plan.days.some((d) => d.weekday !== null)) {
    // Only the first week that isn't finished, so a missed day isn't skipped for good.
    const week = left[0]?.week ?? null;
    const thisWeek = left.filter((d) => d.week === week && d.weekday !== null);
    const wait = (d: PlanDay) => (d.weekday! - weekdayNow + 7) % 7;
    const day = [...thisWeek].sort((a, b) => wait(a) - wait(b))[0] ?? left[0];
    return day ? { day, when: day.weekday === null || day.weekday === weekdayNow ? "today" : "next" } : null;
  }

  if (!repeats) return left[0] ? { day: left[0], when: "today" } : null;
  let last = -1;
  plan.days.forEach((d, i) => {
    const at = doneAt(d);
    if (at && (last < 0 || at > doneAt(plan.days[last]!)!)) last = i;
  });
  return { day: plan.days[(last + 1) % plan.days.length]!, when: "today" };
}

/** Reads a plan saved on this phone. Anything malformed is dropped, so it can't stop the app from opening. */
export function parsePlan(json: string | undefined): Plan | null {
  if (!json) return null;
  try {
    const plan = JSON.parse(json) as Plan;
    return typeof plan?.title === "string" && Array.isArray(plan.days) && plan.days.length > 0 && plan.days.every((d) => Array.isArray(d.exercises)) ? plan : null;
  } catch {
    return null;
  }
}
