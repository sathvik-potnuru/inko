/**
 * Answers "how am I doing?" and questions about past workouts, from the workouts on this
 * phone. Our own code counts and fixed sentences say it, so no number can be made up, and
 * nobody's history is sent anywhere.
 */
import type { Control, HistoryPeriod, MuscleGroup } from "@inko/shared";
import { exerciseById, inMinutes, MUSCLE_LABEL } from "./exercises";
import { formatNumber, formatSeconds, formatWeight, toDisplayWeight } from "./format";
import { allPRs, dayKey, daysThisWeek, doneSets, finished, trainedDays, weekStart, workoutSetCount, workoutVolume } from "./stats";
import type { Unit, Workout, WorkoutSet } from "./types";
import type { VoiceText } from "./voiceText";

const DAY_MS = 86_400_000;
/** A muscle that rested this long is worth a word. */
const LONG_REST_DAYS = 7;
/** Less than this isn't worth saying. */
const MORE_PERCENT = 5;
/** Bulbul reads at most three short sentences well. */
const MOST_SENTENCES = 3;

const noon = (key: string) => Date.parse(`${key}T12:00:00Z`);
/** Whole training days between two moments. */
const daysBetween = (from: string, to: Date) => Math.round((noon(dayKey(to)) - noon(dayKey(from))) / DAY_MS);

/** The workout in progress counts too, with what is ticked so far. */
function withActive(workouts: Workout[], active: Workout | null, now: Date): Workout[] {
  return finished(active && workoutSetCount(active) > 0 ? [{ ...active, endedAt: now.toISOString() }, ...workouts] : workouts);
}

/** The muscle that was trained before but has rested longest, if that's a week or more. */
export function longestRested(workouts: Workout[], now: Date): { muscle: MuscleGroup; days: number } | null {
  const last = new Map<MuscleGroup, string>();
  for (const w of workouts) {
    for (const e of w.exercises) {
      const muscle = exerciseById(e.exerciseId).muscleGroup;
      if (muscle !== "cardio" && doneSets(e.sets).length > 0 && w.startedAt > (last.get(muscle) ?? "")) last.set(muscle, w.startedAt);
    }
  }
  const [oldest] = [...last].sort(([, a], [, b]) => (a < b ? -1 : 1));
  if (!oldest) return null;
  const days = daysBetween(oldest[1], now);
  return days >= LONG_REST_DAYS ? { muscle: oldest[0], days } : null;
}

/**
 * "2 of 4 days this week. New record on Squat! You haven't trained chest in 9 days."
 *
 * @param goal days a week the person wants to train
 */
export function summary(period: "today" | "week", workouts: Workout[], active: Workout | null, goal: number, text: VoiceText, now = new Date()): string {
  const all = withActive(workouts, active, now);
  if (all.length === 0) return text.summaryNone;
  const today = all.filter((w) => dayKey(w.startedAt) === dayKey(now));
  const monday = weekStart(now);
  const inWeek = (w: Workout, start: Date) => weekStart(w.startedAt).getTime() === start.getTime();
  const covered = period === "today" ? today : all.filter((w) => inWeek(w, monday));

  const sentences: string[] = [];
  if (period === "today" && today.length > 0) {
    const exercises = new Set(today.flatMap((w) => w.exercises.filter((e) => doneSets(e.sets).length > 0).map((e) => e.exerciseId)));
    sentences.push(text.summaryToday(today.reduce((n, w) => n + workoutSetCount(w), 0), exercises.size));
  } else {
    sentences.push(text.summaryWeek(daysThisWeek(all, now), goal));
  }

  const ids = new Set(covered.map((w) => w.id));
  const record = allPRs(all).find((pr) => ids.has(pr.workoutId));
  if (record) sentences.push(text.summaryRecord(exerciseById(record.exerciseId).name));

  if (period === "week") {
    // Only up to the same moment last week. A whole week against half a one is always less.
    const before = new Date(monday);
    before.setDate(before.getDate() - 7);
    const sameMoment = now.getTime() - 7 * DAY_MS;
    const volume = (list: Workout[]) => list.reduce((sum, w) => sum + workoutVolume(w), 0);
    const then = volume(all.filter((w) => inWeek(w, before) && Date.parse(w.startedAt) <= sameMoment));
    const percent = then > 0 ? Math.round((volume(covered) / then - 1) * 100) : 0;
    if (percent >= MORE_PERCENT) sentences.push(text.summaryMore(percent));
  }

  const rested = longestRested(all, now);
  const hint = rested && text.summaryRested(MUSCLE_LABEL[rested.muscle].toLowerCase(), rested.days);
  // It's the useful part, so it always gets its place.
  return hint ? [...sentences.slice(0, MOST_SENTENCES - 1), hint].join(" ") : sentences.slice(0, MOST_SENTENCES).join(" ");
}

function inPeriod(period: HistoryPeriod, now: Date): (w: Workout) => boolean {
  if (period === "any") return () => true;
  if (period === "today") return (w) => dayKey(w.startedAt) === dayKey(now);
  if (period === "week" || period === "last_week") {
    const start = weekStart(now);
    if (period === "last_week") start.setDate(start.getDate() - 7);
    return (w) => weekStart(w.startedAt).getTime() === start.getTime();
  }
  // Training days are "2026-12-26", so a month is the start of one.
  const [year, month] = dayKey(now).split("-").map(Number) as [number, number];
  if (period === "year") return (w) => dayKey(w.startedAt).startsWith(`${year}-`);
  // In March, "December" is last year's.
  const wanted = period === "month" ? month : period === "last_month" ? ((month + 10) % 12) + 1 : period;
  const key = `${wanted > month ? year - 1 : year}-${String(wanted).padStart(2, "0")}-`;
  return (w) => dayKey(w.startedAt).startsWith(key);
}

/** The heaviest set, then the one with more reps, then the longest. */
const better = (a: WorkoutSet, b: WorkoutSet) =>
  (a.weightKg ?? 0) - (b.weightKg ?? 0) || (a.reps ?? 0) - (b.reps ?? 0) || (a.seconds ?? 0) - (b.seconds ?? 0);

export interface Answer {
  ok: boolean;
  message: string;
  speech: string;
}

/**
 * @param question what the server understood
 * @param openExerciseId the exercise on the screen, which "this" means
 */
export function answer(
  question: Extract<Control, { type: "ask" }>,
  workouts: Workout[],
  active: Workout | null,
  openExerciseId: string | null,
  unit: Unit,
  text: VoiceText,
  now = new Date(),
): Answer {
  const same = (message: string, ok = true): Answer => ({ ok, message, speech: message });
  const id = question.exercise === "open" ? openExerciseId : question.exercise;
  if (question.exercise === "open" && id === null) return same(text.questions.which_exercise, false);
  const about = id !== null ? exerciseById(id).name : question.muscle ? MUSCLE_LABEL[question.muscle] : "Workouts";

  const setsIn = (w: Workout) =>
    w.exercises
      .filter((e) => (id !== null ? e.exerciseId === id : question.muscle === null || exerciseById(e.exerciseId).muscleGroup === question.muscle))
      .flatMap((e) => doneSets(e.sets));
  // "Last time" means before now, not the set done a minute ago.
  const found = (question.about === "last" ? finished(workouts) : withActive(workouts, active, now))
    .filter(inPeriod(question.period, now))
    .filter((w) => setsIn(w).length > 0)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  if (found.length === 0) return same(text.nothingFound, false);

  if (question.about === "count") return same(`${about}: ${text.times(trainedDays(found).size)}`);
  const latest = found[0]!;
  if (id === null) return same(`${about}: ${text.daysAgo(daysBetween(latest.startedAt, now))}.`);

  // Warm-ups aren't anyone's best, unless there is nothing else.
  const working = (w: Workout) => {
    const sets = setsIn(w);
    const real = sets.filter((s) => s.type !== "warmup");
    return real.length ? real : sets;
  };
  const candidates = (question.about === "last" ? [latest] : found).flatMap((w) => working(w).map((set) => ({ set, w })));
  const best = candidates.reduce((a, b) => (better(b.set, a.set) > 0 ? b : a));
  const when = text.daysAgo(daysBetween(best.w.startedAt, now));
  const { weightKg, reps, seconds } = best.set;
  const time = seconds === null ? "" : inMinutes(id) ? `${formatNumber(seconds / 60)} min` : formatSeconds(seconds);
  const repsText = reps === null ? "" : `${reps} rep${reps === 1 ? "" : "s"}`;
  const weight = weightKg === null ? "" : formatWeight(weightKg, unit);
  const shown = time || (weight && reps !== null ? `${weight} × ${reps}` : weight || repsText);
  const spoken = time || [weightKg === null ? "" : text.spokenWeight(formatNumber(toDisplayWeight(weightKg, unit)), unit), repsText].filter(Boolean).join(", ");
  return { ok: true, message: `${about}: ${shown}, ${when}.`, speech: `${about}: ${spoken}, ${when}.` };
}
