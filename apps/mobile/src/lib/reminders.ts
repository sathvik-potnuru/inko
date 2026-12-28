/**
 * Decides which reminders to send, and when. The phone sends them by itself, so
 * they work offline and need no server. notifications.ts hands them to the phone.
 *
 * A reminder comes when the weekly goal is at risk: as many days are still needed
 * as there are days left in the week, or more, and nothing is logged that day. The
 * longer someone puts it off, the cheekier it gets, up to a limit. They can also ask
 * for one on fixed days.
 *
 * Each day has one at most, at the time the person chose, never between 9 PM and 9 AM.
 */
import type { Lang } from "./signInText";
import { CHEEKIEST, REMINDER_TEXT } from "./reminderText";
import { dayKey, trainedDays, weekStart } from "./stats";
import type { Profile, Workout } from "./types";

export interface Reminders {
  on: boolean;
  /** Days with a reminder even when the goal isn't at risk. 0 is Monday. */
  days: number[];
  /** Minutes after midnight, on the phone's clock. */
  time: number;
  /** Playful teases about effort, never about someone's body. Plain only says how the week is going. */
  tone: "playful" | "plain";
}

export const NO_REMINDERS: Reminders = { on: false, days: [], time: 18 * 60, tone: "playful" };

/** Never between 9 PM and 9 AM. The last one leaves room for a phone that shows it late. */
export const EARLIEST = 9 * 60;
export const LATEST = 20 * 60 + 30;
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

/** "6:00 PM", for minutes after midnight. */
export function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

/** Reads what the phone saved. Anything that isn't right falls back to the default. */
export function parseReminders(json: string | undefined): Reminders {
  try {
    const { on, days, time, tone } = JSON.parse(json ?? "{}") as Partial<Record<keyof Reminders, unknown>>;
    const inRange = typeof time === "number" && Number.isInteger(time) && time >= EARLIEST && time <= LATEST;
    return {
      on: on === true,
      days: Array.isArray(days) ? [0, 1, 2, 3, 4, 5, 6].filter((d) => days.includes(d)) : [],
      time: inRange ? time : NO_REMINDERS.time,
      tone: tone === "plain" ? "plain" : "playful",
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
    /** Days still needed on a day of this week, if it isn't trained. */
    const needed = (day: number) => profile.weeklyGoal - week.slice(0, day).filter((d) => trained.has(d)).length;
    const atRisk = (day: number) => needed(day) > 0 && needed(day) >= 7 - day;

    if (atRisk(weekday)) {
      // How many days in a row it was put off, back to the last workout.
      let putOff = 0;
      while (putOff < weekday && atRisk(weekday - putOff - 1) && !trained.has(week[weekday - putOff - 1]!)) putOff++;
      const [need, left] = [needed(weekday), 7 - weekday];
      plan.push({
        id: `reminder-${key}`,
        at,
        title: reminders.tone === "playful" ? text.playful[Math.min(putOff, CHEEKIEST)]! : text.weeklyGoal,
        body: need > left ? text.behind : need === 1 ? text.lastDay : text.left(need),
      });
    } else if (reminders.days.includes(weekday)) {
      const done = profile.weeklyGoal - needed(weekday);
      plan.push({ id: `reminder-${key}`, at, title: text.train, body: done > 0 ? text.progress(done, profile.weeklyGoal) : text.goal(profile.weeklyGoal) });
    }
  }
  return plan;
}
