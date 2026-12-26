import type { Action, FixLast, LogSets, SetGoal } from "./actions";
import { translate, type Language } from "./i18n";
import { EXERCISES, type Exercise } from "./exercises";

/**
 * The rules for changing a workout log. Plain code: no storage, no screens.
 *
 * Touch uses these now. Voice returns the same `Action`s, so it can be saved
 * through `applyActions` without writing any of this again.
 */

export interface LoggedSet {
  id: string;
  exercise_id: string;
  /** The training day, such as "2026-12-26". See `dayOf`. */
  day: string;
  reps: number | null;
  weight_kg: number | null;
  /** The command that created it, so "the last entry" can be found. */
  command_id: string;
}

export interface Goal {
  id: string;
  kind: "day_sets" | "week_days";
  exercise_id: string | null;
  target: number;
  /** A day_sets goal counts only on this day. A week_days goal continues. */
  starts_on: string;
}

/** How to reverse one command. */
interface UndoEntry {
  command_id: string;
  added: string[];
  /** Earlier versions of sets that were changed or removed, and where they were. */
  previous: Array<{ at: number; set: LoggedSet }>;
  goals: Goal[];
}

export interface TrackerState {
  version: 1;
  name: string | null;
  sets: LoggedSet[];
  goals: Goal[];
  history: UndoEntry[];
}

export const EMPTY_TRACKER: TrackerState = { version: 1, name: null, sets: [], goals: [], history: [] };

/** The same limits the server checks and the database will enforce. */
export const LIMITS = { sets: 20, reps: 200, weightKg: 600, goalSets: 50, goalDays: 7 } as const;

/** Enough to undo a whole workout without the saved file growing forever. */
const MAX_HISTORY = 50;
/** A workout at 1 AM still belongs to the evening before. */
const DAY_STARTS_AT_HOUR = 4;

/** Where a change happens in time, and the id that makes a retry harmless. */
export interface CommandInfo {
  id: string;
  now: Date;
}

export type Problem = "nothing_to_undo" | "nothing_to_fix" | "nothing_to_repeat" | "lower_total";

/** If `problem` is set, `state` is unchanged. */
export interface ChangeResult {
  state: TrackerState;
  problem: Problem | null;
}

// ---- Days ----

const pad = (n: number) => String(n).padStart(2, "0");
const format = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Noon, so that daylight saving changes can't move it to another day. */
const parse = (day: string) => new Date(`${day}T12:00:00`);

/** The training day of a moment, in the phone's own time zone. */
export function dayOf(now: Date): string {
  const d = new Date(now);
  if (d.getHours() < DAY_STARTS_AT_HOUR) d.setDate(d.getDate() - 1);
  return format(d);
}

export function addDays(day: string, count: number): string {
  const d = parse(day);
  d.setDate(d.getDate() + count);
  return format(d);
}

/** The seven days of the week that contains `day`, starting on Monday. */
export function weekOf(day: string): string[] {
  const sinceMonday = (parse(day).getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(day, i - sinceMonday));
}

/** Weeks to draw for a month. null marks a cell outside the month. */
export function monthGrid(month: string): Array<Array<string | null>> {
  const weeks: Array<Array<string | null>> = [];
  let start = weekOf(`${month}-01`)[0]!;
  do {
    weeks.push(weekOf(start).map((day) => (day.startsWith(month) ? day : null)));
    start = addDays(start, 7);
  } while (start.startsWith(month));
  return weeks;
}

export function addMonths(month: string, count: number): string {
  const d = parse(`${month}-01`);
  d.setMonth(d.getMonth() + count);
  return format(d).slice(0, 7);
}

// ---- Reading the log ----

const byId = new Map(EXERCISES.map((e) => [e.id, e]));

export function exerciseName(id: string): string {
  return byId.get(id)?.name ?? id;
}

/** Finds exercises by name, by what people call them, or by muscle group. */
export function searchExercises(query: string, language: Language = "en"): readonly Exercise[] {
  const simple = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
  const q = simple(query);
  if (!q) return EXERCISES;
  const rank = (e: Exercise) => {
    const names = [e.name, ...e.aliases].map(simple);
    if (names.includes(q)) return 0;
    if (names.some((n) => n.startsWith(q))) return 1;
    if (names.some((n) => n.includes(q))) return 2;
    return e.muscleGroup.startsWith(q) || simple(translate(language, e.muscleGroup)).startsWith(q) ? 3 : null;
  };
  return EXERCISES.map((e) => ({ e, r: rank(e) }))
    .filter((x): x is { e: Exercise; r: 0 | 1 | 2 | 3 } => x.r !== null)
    .sort((a, b) => a.r - b.r)
    .map((x) => x.e);
}

export interface ExerciseSets {
  exercise_id: string;
  sets: LoggedSet[];
}

/** One day's sets, grouped by exercise in the order they were first done. */
export function setsByExercise(state: TrackerState, day: string): ExerciseSets[] {
  const groups = new Map<string, LoggedSet[]>();
  for (const set of state.sets) {
    if (set.day !== day) continue;
    groups.set(set.exercise_id, [...(groups.get(set.exercise_id) ?? []), set]);
  }
  return [...groups].map(([exercise_id, sets]) => ({ exercise_id, sets }));
}

export function trainedDays(state: TrackerState): Set<string> {
  return new Set(state.sets.map((s) => s.day));
}

/**
 * Days trained in a row. Today doesn't break it until the day is over, so the
 * streak isn't shown as lost before the person has had a chance to train.
 */
export function streak(state: TrackerState, today: string): number {
  const days = trainedDays(state);
  let day = days.has(today) ? today : addDays(today, -1);
  let count = 0;
  while (days.has(day)) {
    count++;
    day = addDays(day, -1);
  }
  return count;
}

export interface GoalProgress {
  goal: Goal;
  done: number;
}

export function goalProgress(state: TrackerState, today: string): GoalProgress[] {
  const days = trainedDays(state);
  return state.goals
    .filter((g) => g.kind === "week_days" || g.starts_on === today)
    .map((goal) => ({
      goal,
      done:
        goal.kind === "week_days"
          ? weekOf(today).filter((d) => days.has(d)).length
          : state.sets.filter((s) => s.day === today && s.exercise_id === goal.exercise_id).length,
    }));
}

/** The most recent set of an exercise, used to fill in the next one. */
export function lastSetOf(state: TrackerState, exerciseId: string): LoggedSet | null {
  return latest(state.sets.filter((s) => s.exercise_id === exerciseId));
}

/** By day first, because sets can be added to a past day later. */
function latest(sets: LoggedSet[]): LoggedSet | null {
  return sets.reduce<LoggedSet | null>((best, s) => (best && best.day > s.day ? best : s), null);
}

/** "60 kg × 8", leaving out whatever wasn't recorded. */
export function describeSet(set: Pick<LoggedSet, "reps" | "weight_kg">, language: Language = "en"): string {
  const weight = set.weight_kg === null ? null : translate(language, "kg", { n: set.weight_kg });
  if (set.reps === null) return weight ?? translate(language, "done_set");
  return weight ? `${weight} × ${set.reps}` : translate(language, "reps_only", { n: set.reps });
}

// ---- Changing the log ----

/** Saves every action of one command together, so one undo reverses them all. */
export function applyActions(
  state: TrackerState,
  actions: readonly Action[],
  command: CommandInfo,
  /** For adding to a past day from the calendar. */
  day = dayOf(command.now),
): ChangeResult {
  if (state.history.some((h) => h.command_id === command.id)) return ok(state);
  // Undo reads the history, so it can't be mixed into another change.
  if (actions.some((a) => a.type === "undo_last")) return undoLast(state);

  let draft = state;
  for (const action of actions) {
    const result = applyOne(draft, action, command, day);
    if (result.problem) return { state, problem: result.problem };
    draft = result.state;
  }
  return ok(commit(state, draft, command.id));
}

function applyOne(state: TrackerState, action: Action, command: CommandInfo, day: string): ChangeResult {
  switch (action.type) {
    case "log_sets":
      return logSets(state, action, command.id, day);
    case "fix_last":
      return fixLast(state, action, command.id, day);
    case "set_goal":
      return ok(setGoal(state, action, command.id, day));
    case "get_summary": // reads only
    case "undo_last": // handled before this
      return ok(state);
  }
}

function logSets(state: TrackerState, action: LogSets, commandId: string, day: string): ChangeResult {
  let wanted = action.groups.flatMap(({ sets, reps, weight_kg }) =>
    Array.from({ length: sets }, () => ({ reps, weight_kg })),
  );
  if (action.mode === "day_total") {
    const logged = state.sets.filter((s) => s.day === day && s.exercise_id === action.exercise_id).length;
    if (wanted.length < logged) return { state, problem: "lower_total" };
    wanted = wanted.slice(logged);
  }
  return ok(addSets(state, wanted.map((w) => ({ ...w, exercise_id: action.exercise_id })), commandId, day));
}

function addSets(
  state: TrackerState,
  sets: Array<Pick<LoggedSet, "exercise_id" | "reps" | "weight_kg">>,
  commandId: string,
  day: string,
): TrackerState {
  // Counted from what this command already added, so ids never repeat.
  const start = state.sets.filter((s) => s.id.startsWith(`${commandId}:`)).length;
  const added = sets.map((s, i): LoggedSet => ({
    id: `${commandId}:${start + i}`,
    command_id: commandId,
    day,
    exercise_id: s.exercise_id,
    reps: s.reps,
    weight_kg: s.weight_kg,
  }));
  return { ...state, sets: [...state.sets, ...added] };
}

function fixLast(state: TrackerState, fix: FixLast, commandId: string, day: string): ChangeResult {
  const last = state.sets.filter((s) => s.day === day).at(-1);
  if (!last) return { state, problem: "nothing_to_fix" };
  const entry = state.sets.filter(
    (s) => s.day === day && s.command_id === last.command_id && s.exercise_id === last.exercise_id,
  );
  const targets = new Set((fix.which === "last_set" ? [last] : entry).map((s) => s.id));
  const change = (s: LoggedSet): LoggedSet => ({
    ...s,
    exercise_id: fix.exercise_id ?? s.exercise_id,
    reps: fix.reps ?? s.reps,
    weight_kg: fix.weight_kg ?? s.weight_kg,
  });
  let next: TrackerState = { ...state, sets: state.sets.map((s) => (targets.has(s.id) ? change(s) : s)) };

  if (fix.sets !== null) {
    const extra = fix.sets - entry.length;
    if (extra > 0) {
      next = addSets(next, Array.from({ length: extra }, () => change(last)), commandId, day);
    } else if (extra < 0) {
      const dropped = new Set(entry.slice(extra).map((s) => s.id));
      next = { ...next, sets: next.sets.filter((s) => !dropped.has(s.id)) };
    }
  }
  return ok(next);
}

function setGoal(state: TrackerState, action: SetGoal, commandId: string, day: string): TrackerState {
  const same = (g: Goal) =>
    g.kind === action.kind &&
    g.exercise_id === action.exercise_id &&
    (g.kind === "week_days" || g.starts_on === day);
  const goal: Goal = {
    id: `${commandId}:goal:${action.exercise_id ?? "week"}`,
    kind: action.kind,
    exercise_id: action.exercise_id,
    target: action.target,
    starts_on: day,
  };
  return { ...state, goals: [...state.goals.filter((g) => !same(g)), goal] };
}

/** Adds the last set of the day again. */
export function repeatLast(state: TrackerState, command: CommandInfo): ChangeResult {
  if (state.history.some((h) => h.command_id === command.id)) return ok(state);
  const day = dayOf(command.now);
  const last = state.sets.filter((s) => s.day === day).at(-1);
  if (!last) return { state, problem: "nothing_to_repeat" };
  return ok(commit(state, addSets(state, [last], command.id, day), command.id));
}

export function editSet(
  state: TrackerState,
  setId: string,
  change: Partial<Pick<LoggedSet, "exercise_id" | "reps" | "weight_kg">>,
  command: CommandInfo,
): TrackerState {
  const sets = state.sets.map((s) => (s.id === setId ? { ...s, ...change } : s));
  return commit(state, { ...state, sets }, command.id);
}

export function removeSet(state: TrackerState, setId: string, command: CommandInfo): TrackerState {
  return commit(state, { ...state, sets: state.sets.filter((s) => s.id !== setId) }, command.id);
}

export function removeGoal(state: TrackerState, goalId: string, command: CommandInfo): TrackerState {
  return commit(state, { ...state, goals: state.goals.filter((g) => g.id !== goalId) }, command.id);
}

export function undoLast(state: TrackerState): ChangeResult {
  const entry = state.history.at(-1);
  if (!entry) return { state, problem: "nothing_to_undo" };
  const added = new Set(entry.added);
  const sets = state.sets.filter((s) => !added.has(s.id));
  for (const { at, set } of entry.previous) {
    const index = sets.findIndex((s) => s.id === set.id);
    if (index >= 0) sets[index] = set;
    else sets.splice(at, 0, set); // back where it was, so set numbers stay right
  }
  return ok({ ...state, sets, goals: entry.goals, history: state.history.slice(0, -1) });
}

const ok = (state: TrackerState): ChangeResult => ({ state, problem: null });

/** Works out how to reverse a change and records it. No change, no record. */
function commit(before: TrackerState, after: TrackerState, commandId: string): TrackerState {
  const old = new Map(before.sets.map((s) => [s.id, s]));
  const now = new Map(after.sets.map((s) => [s.id, s]));
  const added = after.sets.filter((s) => !old.has(s.id)).map((s) => s.id);
  const same = (a: LoggedSet, b: LoggedSet | undefined) =>
    b !== undefined && a.exercise_id === b.exercise_id && a.reps === b.reps && a.weight_kg === b.weight_kg;
  const previous = before.sets
    .map((set, at) => ({ at, set }))
    .filter(({ set }) => !same(set, now.get(set.id)));
  if (!added.length && !previous.length && before.goals === after.goals) return before;
  const entry: UndoEntry = { command_id: commandId, added, previous, goals: before.goals };
  return { ...after, history: [...before.history, entry].slice(-MAX_HISTORY) };
}
