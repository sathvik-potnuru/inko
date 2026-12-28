import { couldMean, exercisesNamed } from "./names";
import type { RawAction } from "./tools";

/**
 * Repairs small mistakes 105B makes often, before check.ts looks at the numbers.
 *
 * Each one was seen with real sentences. Without these, Inko would ask people to say a
 * right sentence again. Which number is the weight and which the reps is in units.ts.
 */

type LogSets = Extract<RawAction, { type: "log_sets" }>;

/**
 * @param raw what 105B chose
 * @param sentence what the person said
 * @returns the same actions, with split sets joined, empty sets left out, and the exercise
 *   that was named
 */
export function tidy(raw: RawAction[], sentence: string): RawAction[] {
  return withNamedExercise(withoutEmptyRepeats(raw.map(joinSplitSets).map(withoutEmptyGroups)), sentence);
}

/**
 * Joins a set split in two at a comma. "13 kilos, 15 reps" once came back as
 * 13 kg with no reps, then 15 reps with no weight. A weight on its own followed
 * by reps on their own is always one set, so they become one group.
 *
 * It also carries a weight forward. "60 kilo, 10, 8, 6" came back with 60 kg on
 * the first set only, and the other two would have been saved with no weight.
 */
function joinSplitSets(action: RawAction): RawAction {
  if (action.type !== "log_sets") return action;
  const groups: LogSets["groups"] = [];
  for (const group of action.groups) {
    const before = groups.at(-1);
    const weightThenReps = before?.reps === null && before.weight !== null && group.weight === null && group.reps !== null;
    const repsThenWeight = before?.weight === null && before.reps !== null && group.reps === null && group.weight !== null;
    if (before && before.sets === 1 && group.sets === 1 && (weightThenReps || repsThenWeight)) {
      groups[groups.length - 1] = { sets: 1, reps: before.reps ?? group.reps, weight: before.weight ?? group.weight, unit: before.unit ?? group.unit };
    } else if (before && before.weight !== null && group.weight === null && group.reps !== null) {
      // "60 kilo, 10, 8, 6": the weight is said once and holds for the sets after it.
      groups.push({ ...group, weight: before.weight, unit: before.unit });
    } else groups.push(group);
  }
  return { ...action, groups };
}

/**
 * Drops sets 105B added with nothing new in them. "3 sets of 10, 12 kilo" came
 * back as 3 × 12 kg × 10, then a set with no reps and the same weight or none,
 * and Inko asked "How many?". A set with a new weight and no reps stays, because
 * Inko should ask for its reps: "12 kilo 10 reps, then 15 kilo".
 */
function withoutEmptyGroups(action: RawAction): RawAction {
  if (action.type !== "log_sets" || !action.groups.some((g) => g.reps !== null)) return action;
  const groups = action.groups.filter(
    (g, i) => g.reps !== null || (g.weight !== null && !action.groups.slice(0, i).some((before) => before.weight === g.weight)),
  );
  return { ...action, groups };
}

/**
 * Drops a log_sets call with no numbers at all when another call in the same
 * sentence logs numbers for that exercise. 105B sometimes adds one after "10 reps,
 * 20 kilo", and the app would then add an empty set and ask for its reps.
 */
function withoutEmptyRepeats(raw: RawAction[]): RawAction[] {
  const empty = (action: RawAction) =>
    action.type === "log_sets" && action.groups.every((g) => g.sets === 1 && g.reps === null && g.weight === null);
  return raw.filter(
    (action) =>
      !empty(action) ||
      !raw.some((other) => other !== action && !empty(other) && other.type === "log_sets" && action.type === "log_sets" && other.exercise_id === action.exercise_id),
  );
}

/**
 * Uses the exercise the sentence names, when it names exactly one.
 *
 * 105B once logged "Dumbbell curls, 12 kilos, 12 reps" as barbell curl. Prism
 * caught it, so Inko kept asking. Our matcher reads the longest name it finds,
 * so "dumbbell curl" wins over "curl". A short name that could mean 105B's pick
 * is left alone: after incline bench, people just say "bench".
 */
function withNamedExercise(raw: RawAction[], sentence: string): RawAction[] {
  const named = [...new Set(exercisesNamed(sentence))];
  const [log] = raw;
  if (named.length !== 1 || raw.length !== 1 || log?.type !== "log_sets") return raw;
  const id = named[0]!;
  if (log.exercise_id === id || (log.exercise_id !== "unclear" && couldMean(id, log.exercise_id))) return raw;
  return [{ ...log, exercise_id: id }];
}
