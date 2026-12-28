/**
 * Decides which reminders to send, and when. The phone sends them by itself, so
 * they work offline and need no server. notifications.ts hands them to the phone.
 *
 * Each day has one reminder at most, at the time the person chose:
 *   - on a day they chose: time to train
 *   - on another day: only if they have to train every day that's left to reach
 *     their weekly goal
 * A day that was already trained has none.
 */
import type { Lang } from "./signInText";
import { REMINDER_TEXT } from "./reminderText";
import { dayKey, trainedDays, weekStart } from "./stats";
import type { Profile, Workout } from "./types";

export interface Reminders {
  on: boolean;
  /** Days to train, 0 is Monday. */
  days: number[];
  /** Minutes after midnight, on the phone's clock. */
  time: number;
  /** Also remind on other days when the weekly goal is about to be missed. */
  goal: boolean;
}

export const NO_REMINDERS: Reminders = { on: false, days: [], time: 18 * 60, goal: true };

/** A training day begins at 4 AM, so an earlier reminder would be about the day before. */
export const EARLIEST = 5 * 60;
export const LATEST = 23 * 60 + 30;
export const TIME_STEP = 30;

/** Someone who stops opening Inko isn't reminded for longer than this. iPhones keep at most 64. */
export const DAYS_AHEAD = 14;

export interface PlannedReminder {
  /** One for each day, so planning again replaces it. */
  id: string;
  at: Date;
  title: string;
  body: string;
}

/** Days that fit a weekly goal, with rest in between. Used until the person chooses. */
export const daysForGoal = (goal: number): number[] => [[0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]][goal - 1] ?? [0, 1, 2, 3, 4, 5, 6];

/** "6:00 PM", for minutes after midnight. */
export function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

/** Reads what the phone saved. Anything that isn't right falls back to the default. */
export function parseReminders(json: string | undefined): Reminders {
  try {
    const { on, days, time, goal } = JSON.parse(json ?? "{}") as Partial<Record<keyof Reminders, unknown>>;
    const inRange = typeof time === "number" && Number.isInteger(time) && time >= EARLIEST && time <= LATEST;
    return {
      on: on === true,
      days: Array.isArray(days) ? [0, 1, 2, 3, 4, 5, 6].filter((d) => days.includes(d)) : [],
      time: inRange ? time : NO_REMINDERS.time,
      goal: goal !== false,
    };
  } catch {
    return NO_REMINDERS;
  }
}

interface Person {
  reminders: Reminders;
  profile: Profile;
  workouts: Workout[];
  /** The workout in progress. Its day counts as trained, so nobody is told to train while they do. */
  active: Workout | null;
  language: Lang | null;
}

/**
 * The reminders for the days ahead, as if nobody trains again. Plan again after
 * each workout, and the ones that aren't needed any more are gone.
 */
export function planReminders({ reminders, profile, workouts, active, language }: Person, now = new Date()): PlannedReminder[] {
  // Without a name nobody has started yet, or they just logged out.
  if (!reminders.on || !profile.name) return [];
  const text = REMINDER_TEXT[language ?? "en"];
  const trained = trainedDays(workouts);
  if (active) trained.add(dayKey(active.startedAt));

  const today = new Date(`${dayKey(now)}T12:00:00`);
  const plan: PlannedReminder[] = [];
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, reminders.time);
    const key = dayKey(at);
    if (at <= now || trained.has(key)) continue;

    const monday = weekStart(at);
    const week = Array.from({ length: 7 }, (_, d) => dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + d, 12)));
    const weekday = week.indexOf(key);
    const done = week.filter((d) => trained.has(d)).length;
    const left = profile.weeklyGoal - done;

    if (reminders.days.includes(weekday)) {
      plan.push({ id: `reminder-${key}`, at, title: text.train, body: done > 0 ? text.progress(done, profile.weeklyGoal) : text.goal(profile.weeklyGoal) });
    } else if (reminders.goal && left > 0 && left === 7 - weekday) {
      plan.push({ id: `reminder-${key}`, at, title: text.weeklyGoal, body: left === 1 ? text.lastDay : text.left(left) });
    }
  }
  return plan;
}
