/** What a workout says when it's shared outside Inko. The person sees and can edit it before posting. */
import { exerciseById } from "./exercises";
import { formatDate, formatDuration, formatThousands, formatVolume, formatWeight } from "./format";
import { workoutDurationSeconds, workoutPRs, workoutSetCount, workoutVolume } from "./stats";
import type { Unit, Workout } from "./types";

export const INKO_LINK = "https://inko-gym.pages.dev";
/** What fits on the picture. */
const MOST_EXERCISES = 5;

/** What the share picture shows. */
export interface ShareFacts {
  name: string;
  date: string;
  /** The largest thing on it: the volume, or the sets when nothing was lifted. */
  main: { value: string; label: string };
  others: { value: string; label: string }[];
  exercises: { name: string; best: string }[];
  /** Exercises that didn't fit. */
  more: number;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Never holds notes, goals or injuries. */
export function shareFacts(workout: Workout, workouts: Workout[], unit: Unit): ShareFacts {
  const kg = workoutVolume(workout);
  const sets = workoutSetCount(workout);
  const prs = workoutPRs(workout, workouts).length;
  const exercises = workout.exercises.flatMap((e) => {
    const done = e.sets.filter((s) => s.done && s.type !== "warmup");
    const best = [...done].sort((a, b) => (b.weightKg ?? 0) - (a.weightKg ?? 0) || (b.reps ?? 0) - (a.reps ?? 0) || (b.seconds ?? 0) - (a.seconds ?? 0))[0];
    if (!best) return [];
    const amount = best.reps != null ? `${best.reps} reps` : best.seconds != null ? `${best.seconds} s` : "";
    return [{ name: exerciseById(e.exerciseId).name, best: best.weightKg ? `${formatWeight(best.weightKg, unit)}${best.reps != null ? ` × ${best.reps}` : ""}` : amount }];
  });
  const setsStat = { value: formatThousands(sets), label: sets === 1 ? "set" : "sets" };
  return {
    name: workout.name,
    date: formatDate(workout.startedAt),
    main: kg > 0 ? { value: formatVolume(kg, unit), label: "lifted" } : setsStat,
    others: [
      ...(kg > 0 ? [setsStat] : []),
      { value: formatDuration(workoutDurationSeconds(workout)), label: "time" },
      ...(prs > 0 ? [{ value: String(prs), label: prs === 1 ? "PR" : "PRs" }] : []),
    ],
    exercises: exercises.slice(0, MOST_EXERCISES),
    more: Math.max(0, exercises.length - MOST_EXERCISES),
  };
}

/** The words to post: the person's own first, then the numbers. */
export function shareText(workout: Workout, workouts: Workout[], unit: Unit, caption: string): string {
  const kg = workoutVolume(workout);
  const prs = workoutPRs(workout, workouts).length;
  const numbers = [
    plural(workoutSetCount(workout), "set"),
    kg > 0 ? `${formatVolume(kg, unit)} lifted` : "",
    formatDuration(workoutDurationSeconds(workout)),
    prs > 0 ? plural(prs, "PR") : "",
  ].filter(Boolean);
  return [caption.trim(), `${workout.name}: ${numbers.join(", ")}`, `Logged with Inko ${INKO_LINK}`].filter(Boolean).join("\n\n");
}

/** Pages that open with the words filled in. Neither can be given a picture. */
export const postLink = (site: "whatsapp" | "x", text: string) =>
  site === "whatsapp" ? `https://wa.me/?text=${encodeURIComponent(text)}` : `https://x.com/intent/post?text=${encodeURIComponent(text)}`;
