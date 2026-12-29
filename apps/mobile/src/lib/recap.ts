/**
 * The story of a day or a week: what was lifted, which muscles worked, what was eaten,
 * what got stronger, and the week so far. Our own code counts; the "why" lines are fixed
 * and general. Nothing here says how much training or food did on its own, because no
 * app can know that, and food is never called good or bad.
 */
import { dayFrom } from "./dayLog";
import { exerciseById, exerciseKind, MUSCLE_GROUPS, MUSCLE_LABEL } from "./exercises";
import { formatDate, formatThousands, formatVolume, formatWeight } from "./format";
import { INKO_LINK, type ShareFacts } from "./shareWorkout";
import { allPRs, dayKey, exercisesDone, exerciseTrend, finished, setsPerMuscle, weekDays, weekKey, weekStreak, workoutSetCount, workoutVolume } from "./stats";
import type { DayLog, Profile, Workout } from "./types";

export type Of = "day" | "week";

/** When someone wants to see their story. */
export interface RecapSettings {
  /** On the page after finishing a workout. */
  afterWorkout: boolean;
  /** On Home at the end of a day with a workout or food. */
  daily: boolean;
  /** On Home on Sunday, and on Monday if it wasn't opened. */
  weekly: boolean;
  /** Minutes after midnight for the last two. */
  time: number;
  /** The last day and week that were opened or put away, so they aren't offered again. */
  seenDay: string | null;
  seenWeek: string | null;
}

/** The earliest and latest time to choose, and the step between. */
export const FROM = 12 * 60;
export const TO = 23 * 60;
export const STEP = 30;

export const RECAP_DEFAULT: RecapSettings = { afterWorkout: true, daily: false, weekly: true, time: 20 * 60, seenDay: null, seenWeek: null };

/** Reads what the phone saved. Anything that isn't right falls back to the default. */
export function parseRecap(json: string | undefined): RecapSettings {
  try {
    const saved = JSON.parse(json ?? "{}") as Partial<Record<keyof RecapSettings, unknown>>;
    const flag = (key: "afterWorkout" | "daily" | "weekly") => (typeof saved[key] === "boolean" ? saved[key] : RECAP_DEFAULT[key]);
    const text = (key: "seenDay" | "seenWeek") => (typeof saved[key] === "string" ? saved[key] : null);
    const { time } = saved;
    const inRange = typeof time === "number" && Number.isInteger(time) && time >= FROM && time <= TO;
    return { afterWorkout: flag("afterWorkout"), daily: flag("daily"), weekly: flag("weekly"), time: inRange ? time : RECAP_DEFAULT.time, seenDay: text("seenDay"), seenWeek: text("seenWeek") };
  } catch {
    return RECAP_DEFAULT;
  }
}

interface Shown {
  title: string;
  /** Counts up from 0 to this. */
  to: number;
  show: (n: number) => string;
  label: string;
  /** One plain sentence on what this does for the body. */
  why: string;
}
export type Scene = Shown &
  (
    | { id: "lift"; plates: number }
    | { id: "muscles"; bars: { name: string; sets: number }[] }
    | { id: "food"; /** 0 to 1 */ fill: number }
    | { id: "stronger"; points: number[] }
    | { id: "week"; days: { letter: string; done: boolean }[] }
  );

export interface Recap {
  of: Of;
  /** The day, or the Monday of the week. */
  key: string;
  when: string;
  scenes: Scene[];
  /** The workouts it's about, newest first. */
  workouts: Workout[];
}

export interface Log {
  workouts: Workout[];
  days: DayLog[];
  profile: Profile;
  proteinGoal: number | null;
}

const noon = (key: string) => new Date(`${key}T12:00:00`);
const plural = (n: number, word: string) => `${formatThousands(n)} ${word}${n === 1 ? "" : "s"}`;

export const keyNow = (of: Of, now = new Date()) => (of === "day" ? dayKey(now) : weekKey(now));

function whenText(of: Of, key: string, now: Date): string {
  const today = keyNow(of, now);
  if (key === today) return of === "day" ? "Today" : "This week";
  if (key === dayFrom(today, of === "day" ? -1 : -7)) return of === "day" ? "Yesterday" : "Last week";
  const date = formatDate(noon(key).toISOString());
  return of === "day" ? date : `Week of ${date}`;
}

/**
 * @param food false leaves out what was eaten, for sharing
 * @returns null when nothing was written down in that time
 */
export function makeRecap(of: Of, key: string, { workouts: all, days, profile, proteinGoal }: Log, { food = true, now = new Date() } = {}): Recap | null {
  const { unit, weeklyGoal } = profile;
  const last = of === "day" ? key : dayFrom(key, 6);
  // Up to then, so an older story keeps its numbers.
  const until = finished(all).filter((w) => dayKey(w.startedAt) <= last);
  const workouts = until.filter((w) => dayKey(w.startedAt) >= key && workoutSetCount(w) > 0).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const eaten = food ? days.filter((d) => d.id >= key && d.id <= last && (d.proteinG !== null || d.energyKcal !== null)) : [];
  if (workouts.length === 0 && eaten.length === 0) return null;
  const end = noon(last < dayKey(now) ? last : dayKey(now));

  const scenes: Scene[] = [];
  const sets = workouts.reduce((n, w) => n + workoutSetCount(w), 0);
  if (sets > 0) {
    const kg = workouts.reduce((n, w) => n + workoutVolume(w), 0);
    scenes.push({
      id: "lift",
      plates: Math.min(5, Math.ceil(sets / (of === "day" ? 4 : 12))),
      title: "You lifted",
      to: kg > 0 ? kg : sets,
      show: kg > 0 ? (n) => formatVolume(n, unit) : (n) => plural(Math.round(n), "set"),
      label: kg > 0 ? `in ${plural(sets, "set")}${of === "week" ? `, ${plural(workouts.length, "workout")}` : ""}` : `in ${plural(workouts.length, "workout")}`,
      why: "Hard sets are the signal. They tell your muscles to come back stronger.",
    });
    const perMuscle = setsPerMuscle(workouts, new Date(0));
    const bars = MUSCLE_GROUPS.filter((m) => perMuscle[m] > 0)
      .sort((a, b) => perMuscle[b] - perMuscle[a])
      .slice(0, 5)
      .map((m) => ({ name: MUSCLE_LABEL[m], sets: perMuscle[m] }));
    if (bars.length) {
      scenes.push({ id: "muscles", bars, title: "You worked", to: bars.length, show: (n) => plural(Math.round(n), "muscle group"), label: bars.length > 1 ? `most of all ${bars[0]!.name.toLowerCase()}` : bars[0]!.name, why: "They rebuild over the next day or two, mostly while you rest and sleep." });
    }
  }

  const protein = eaten.filter((d) => d.proteinG !== null);
  const energy = eaten.filter((d) => d.energyKcal !== null);
  const written = (n: number) => (of === "week" ? ` a day, on ${plural(n, "day")} you wrote down` : "");
  if (protein.length) {
    const grams = protein.reduce((n, d) => n + d.proteinG!, 0) / protein.length;
    scenes.push({
      id: "food",
      fill: proteinGoal ? Math.min(1, grams / proteinGoal) : 1,
      title: "You ate",
      to: grams,
      show: (n) => `${Math.round(n)} g`,
      label: `of protein${written(protein.length)}${proteinGoal ? `. Your goal is ${proteinGoal} g` : ""}`,
      why: "Protein is what muscles are rebuilt from after training.",
    });
  } else if (energy.length) {
    scenes.push({ id: "food", fill: 1, title: "You ate", to: energy.reduce((n, d) => n + d.energyKcal!, 0) / energy.length, show: (n) => `${formatThousands(Math.round(n))} kcal`, label: `of energy${written(energy.length)}`, why: "Food is the energy for your sets, and for recovering after them." });
  }

  // The lift from this time that grew most in two months, compared with where it started.
  const grown = exercisesDone(workouts)
    .filter((e) => exerciseKind(e.exerciseId) === "weight_reps")
    .flatMap((e) => {
      const trend = exerciseTrend(until, e.exerciseId, "max", end.getTime());
      return trend?.change && trend.change > 0 ? [{ ...e, points: trend.points, change: trend.change, share: trend.change / Math.max(1, trend.points[0]!) }] : [];
    })
    .sort((a, b) => b.share - a.share)[0];
  if (grown) {
    scenes.push({
      id: "stronger",
      points: grown.points,
      title: "You got stronger",
      to: grown.change,
      show: (n) => `+${formatWeight(n, unit)}`,
      label: `${exerciseById(grown.exerciseId).name}, estimated max, last 2 months`,
      why: "Training, food and rest did this together. Inko can't tell how much each one did.",
    });
  }

  const week = weekDays(until, end);
  const done = week.filter((d) => d.done).length;
  if (done > 0) {
    const streak = weekStreak(until, weeklyGoal, end);
    const left = weeklyGoal - done;
    scenes.push({
      id: "week",
      days: week.map(({ letter, done: trained }) => ({ letter, done: trained })),
      title: of === "week" ? "You showed up" : "Your week so far",
      to: done,
      show: (n) => `${Math.round(n)} of ${plural(weeklyGoal, "day")}`,
      label: left > 0 && last >= dayKey(now) ? `${left} more to reach your goal${streak ? ` and keep your ${streak}-week streak` : ""}` : streak ? `${streak}-week streak` : "Every one of them counts",
      why: "Coming back every week does more than one very hard day.",
    });
  }
  return { of, key, when: whenText(of, key, now), scenes, workouts };
}

/** What the share picture shows. Food only when the person chose to include it, in `recap`. */
export function recapFacts(recap: Recap, all: Workout[]): ShareFacts {
  const find = <T extends Scene["id"]>(id: T) => recap.scenes.find((x): x is Extract<Scene, { id: T }> => x.id === id);
  const [lift, food, stronger, week] = [find("lift"), find("food"), find("stronger"), find("week")];
  const main = lift ?? food!;
  const ids = new Set(recap.workouts.map((w) => w.id));
  const prs = allPRs(all).filter((p) => ids.has(p.workoutId)).length;
  const sets = recap.workouts.reduce((n, w) => n + workoutSetCount(w), 0);
  return {
    name: recap.of === "day" ? "My day" : "My week",
    date: recap.when,
    main: { value: main.show(main.to), label: main.id === "lift" ? "lifted" : "eaten" },
    others: [
      ...(sets ? [{ value: String(sets), label: sets === 1 ? "set" : "sets" }] : []),
      ...(recap.of === "week" && week ? [{ value: String(week.to), label: week.to === 1 ? "day" : "days" }] : []),
      ...(prs ? [{ value: String(prs), label: prs === 1 ? "PR" : "PRs" }] : []),
    ],
    exercises: [
      ...(stronger ? [{ name: stronger.label.split(",")[0]!, best: stronger.show(stronger.to) }] : []),
      ...(find("muscles")?.bars.slice(0, 3).map((b) => ({ name: b.name, best: plural(b.sets, "set") })) ?? []),
      ...(food && main !== food ? [{ name: recap.of === "week" ? "Food, each day" : "Food", best: food.show(food.to) + (food.show(1).endsWith("g") ? " protein" : "") }] : []),
    ],
    more: 0,
  };
}

/** The words to post with it. */
export function recapWords(recap: Recap): string {
  const part = (id: Scene["id"]) => recap.scenes.find((x) => x.id === id);
  const [lift, food, stronger, week] = [part("lift"), part("food"), part("stronger"), part("week")];
  const facts = [
    lift && `${lift.show(lift.to)} ${lift.label}`,
    food && `${food.show(food.to)} ${food.label.split(".")[0]}`,
    stronger && `${stronger.label.split(",")[0]} ${stronger.show(stronger.to)} in 2 months`,
    week && recap.of === "week" && `${week.show(week.to)} trained`,
  ].filter(Boolean);
  return `${recap.of === "day" ? "My day" : "My week"} in the gym: ${facts.join(". ")}.`;
}
export const withLink = (words: string) => `${words}\n\nLogged with Inko ${INKO_LINK}`;

const minutesOf = (d: Date) => d.getHours() * 60 + d.getMinutes();
const has = (of: Of, key: string, log: Log, now: Date) => makeRecap(of, key, log, { now }) !== null;

/** The story Home should offer now, if any. The week comes first. */
export function dueRecap(settings: RecapSettings, log: Log, now = new Date()): { of: Of; key: string } | null {
  const today = dayKey(now);
  // After midnight it's still the same training day, so its evening has come.
  const late = minutesOf(now) >= settings.time || now.getHours() < 4;
  if (settings.weekly) {
    const monday = weekKey(now);
    const key = today === dayFrom(monday, 6) && late ? monday : today === monday ? dayFrom(monday, -7) : null;
    if (key && settings.seenWeek !== key && has("week", key, log, now)) return { of: "week", key };
  }
  if (settings.daily && late && settings.seenDay !== today && has("day", today, log, now)) return { of: "day", key: today };
  return null;
}

/** Remembers that a story was opened or put away. */
export const seen = (settings: RecapSettings, of: Of, key: string): RecapSettings => ({ ...settings, [of === "day" ? "seenDay" : "seenWeek"]: key });
