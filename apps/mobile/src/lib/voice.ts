/**
 * Turns what Inko understood into changes to the workout in progress.
 *
 * Plain functions: no screens, no network and no storage, so every rule can be
 * tested. The server has already checked that each number was really said.
 *
 * Two rules matter most here:
 * 1. A set is ticked only if the person said the reps. A routine shows planned
 *    reps in the row, but a plan isn't what they did.
 * 2. One sentence is one change. If part of it can't be done, nothing is saved.
 */
import type { Action, CommandContext, FixLast, LogSets } from "@inko/shared";
import { exerciseById, exerciseKind, isCustom } from "./exercises";
import { formatNumber, formatWeight, toDisplayWeight } from "./format";
import { newId } from "./id";
import { injuriesHit, type BodyArea } from "./injuries";
import { VOICE_TEXT, type ReplyLang, type VoiceText } from "./voiceText";
import type { Profile, Unit, Workout, WorkoutExercise, WorkoutSet } from "./types";

/** One set before and after a voice change. `before` is null for a new set. */
interface SetChange {
  exerciseRowId: string;
  setId: string;
  before: WorkoutSet | null;
  after: WorkoutSet | null;
  /** Where the set was, so undo can put a removed one back in its place. */
  index: number;
}

/** What one sentence changed. Undo reverses exactly this and nothing else. */
export interface VoiceEntry {
  workoutId: string;
  changes: SetChange[];
  /** Exercises this sentence added to the workout. */
  addedRows: string[];
  /** The sets that "nahi, 10 reps" would change. */
  last: { exerciseId: string; exerciseRowId: string; setIds: string[] };
  /** True while Inko waits for the reps. */
  needsReps: boolean;
}

/**
 * A reply in two forms. "60 kg × 8" is quick to read, but Bulbul says it as
 * "sixty kilogram times eight", so `speech` has "60 kilos, 8 reps" instead.
 */
interface Reply {
  message: string;
  speech: string;
}

export type VoiceResult =
  | ({ ok: true; workout: Workout; history: VoiceEntry[]; asking: boolean; canUndo: boolean; restSeconds: number } & Reply)
  | ({ ok: false } & Reply);

export type VoiceSettings = Pick<Profile, "unit" | "defaultRestSeconds">;

/** Stops the whole sentence. `applyVoice` turns it into a message. */
class CannotDo extends Error {}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
/** A sentence that is fine to read and to hear. */
const same = (text: string): Reply => ({ message: text, speech: text });
const join = (parts: Reply[]): Reply => ({
  message: parts.map((p) => p.message).join(" "),
  speech: parts.map((p) => p.speech).join(" "),
});
const countsAsSet = (s: WorkoutSet) => s.done && s.type !== "warmup";

/**
 * What the server needs to know to understand the next sentence.
 *
 * Once the rest is over, or the person moves to another exercise, the last set
 * is done with: whatever comes next is a new set, so the server isn't told about
 * the last one and can't change it. The exception is when Inko asked for the
 * reps and is still waiting.
 *
 * @param openRowId the exercise open on the screen, so a set that names none is for it
 * @param resting true while the rest timer runs, when "nahi, 10 reps" can still change the last set
 */
export function voiceContext(
  workout: Workout,
  history: VoiceEntry[],
  { openRowId = null, resting = true }: { openRowId?: string | null; resting?: boolean } = {},
): CommandContext {
  const sets = new Map<string, number>();
  for (const e of workout.exercises) {
    // The server knows only the built-in exercises and refuses a request with any other id.
    if (isCustom(e.exerciseId)) continue;
    const n = e.sets.filter((s) => s.done).length;
    if (n > 0) sets.set(e.exerciseId, (sets.get(e.exerciseId) ?? 0) + n);
  }
  const latest = history.filter((h) => h.workoutId === workout.id).at(-1);
  // A change is for the exercise on the screen. Moving to another one means the last set is done with.
  const sameExercise = openRowId === null || latest?.last.exerciseRowId === openRowId;
  const entry = latest && ((resting && sameExercise) || latest.needsReps) ? latest : undefined;
  const open = workout.exercises.find((e) => e.id === openRowId);
  return {
    today: [...sets].slice(0, 50).map(([exercise_id, n]) => ({ exercise_id, sets: n })),
    goals: [],
    last_command: entry ? { exercise_id: entry.last.exerciseId, sets_added: entry.last.setIds.length } : null,
    inko_just_asked: entry?.needsReps ? "reps" : null,
    open_exercise: open && !isCustom(open.exerciseId) ? open.exerciseId : null,
  };
}

/**
 * Applies everything one sentence asked for.
 *
 * @param workout the workout in progress. It is never changed; a new one is returned
 * @param history earlier voice changes, oldest first, used by undo and fix
 * @param actions what the server understood, already checked
 * @param settings the person's unit and usual rest time
 * @param lang the language to answer in
 * @returns the new workout and what to tell the person, or only a message if nothing was changed
 */
export function applyVoice(
  workout: Workout,
  history: VoiceEntry[],
  actions: Action[],
  settings: VoiceSettings,
  lang: ReplyLang = "en",
): VoiceResult {
  const text = VOICE_TEXT[lang];
  const mine = history.filter((h) => h.workoutId === workout.id);
  try {
    const [first] = actions;
    if (!first) throw new CannotDo(text.problems.not_understood);
    if (actions.some((a) => a.type === "set_goal")) throw new CannotDo(text.goalsLater);
    if (actions.some((a) => a.type === "get_summary")) throw new CannotDo(text.summaryLater);

    if (first.type === "log_sets") {
      const logs = actions.filter((a) => a.type === "log_sets");
      if (logs.length === actions.length) return log(workout, mine, logs, settings, text);
    }
    if (actions.length > 1) throw new CannotDo(text.oneChange);
    if (first.type === "fix_last") return fix(workout, mine, first, settings.unit, text);
    return undo(workout, mine, text);
  } catch (e) {
    if (e instanceof CannotDo) return { ok: false, ...same(e.message) };
    throw e;
  }
}

function replaceRow(workout: Workout, row: WorkoutExercise): Workout {
  return { ...workout, exercises: workout.exercises.map((e) => (e.id === row.id ? row : e)) };
}

function log(start: Workout, history: VoiceEntry[], logs: LogSets[], { unit, defaultRestSeconds }: VoiceSettings, text: VoiceText): VoiceResult {
  let workout = start;
  const changes: SetChange[] = [];
  const addedRows: string[] = [];
  const replies: Reply[] = [];
  // Rows this sentence already filled. Without reps they stay unticked, so they
  // would look free to the next set.
  const used = new Set<string>();
  const canFill = (s: WorkoutSet) => isFree(s) && !used.has(s.id);
  let last: VoiceEntry["last"] | null = null;
  let needsReps = false;
  let restSeconds = 0;

  for (const action of logs) {
    const { name } = exerciseById(action.exercise_id);
    const kind = exerciseKind(action.exercise_id);
    if (kind === "duration") throw new CannotDo(text.timed(name));

    // The same exercise can be in a workout twice. Fill the one with a free row.
    const rows = workout.exercises.filter((e) => e.exerciseId === action.exercise_id);
    let row = rows.find((e) => e.sets.some(canFill)) ?? rows.at(-1);
    if (!row) {
      row = { id: newId(), exerciseId: action.exercise_id, restSeconds: defaultRestSeconds, notes: "", sets: [] };
      workout = { ...workout, exercises: [...workout.exercises, row] };
      addedRows.push(row.id);
    }

    const done = rows.reduce((n, e) => n + e.sets.filter(countsAsSet).length, 0);
    let wanted = action.groups.flatMap((g) => Array.from({ length: g.sets }, () => g));
    if (action.mode === "day_total") {
      if (wanted.length < done) {
        throw new CannotDo(text.tooManyLogged(name, done, wanted.length));
      }
      if (wanted.length === done) throw new CannotDo(text.alreadyLogged(name, done));
      wanted = wanted.slice(done);
    }

    const setIds: string[] = [];
    for (const said of wanted) {
      const sets: WorkoutSet[] = [...row.sets];
      const free = sets.findIndex(canFill);
      const index = free < 0 ? sets.length : free;
      const before = sets[free] ?? null;
      const base = before ?? { id: newId(), type: "normal" as const, weightKg: null, reps: null, seconds: null, done: false };
      const after: WorkoutSet = {
        ...base,
        // A weight already in the row, or its goal, is on screen and is what they planned to
        // lift, so it stays unless they said another one.
        weightKg: kind === "reps" ? null : (said.weight_kg ?? base.weightKg ?? base.goal?.weightKg ?? null),
        reps: said.reps ?? base.reps,
        done: said.reps !== null,
      };
      if (said.reps === null) needsReps = true;
      else restSeconds = row.restSeconds;
      sets[index] = after;
      row = { ...row, sets };
      changes.push({ exerciseRowId: row.id, setId: after.id, before, after, index });
      setIds.push(after.id);
      used.add(after.id);
    }
    workout = replaceRow(workout, row);
    last = { exerciseId: action.exercise_id, exerciseRowId: row.id, setIds };
    replies.push(describe(row, setIds, unit, text));
    if (kind === "reps" && action.groups.some((g) => g.weight_kg !== null)) {
      replies.push(same(text.weightNotSaved(name)));
    }
  }

  const entry: VoiceEntry = { workoutId: workout.id, changes, addedRows, last: last!, needsReps };
  if (needsReps) replies.push(same(replies.length > 1 ? text.howManyRepsLast : text.howManyReps));
  return { ok: true, workout, history: [...history, entry], ...join(replies), asking: needsReps, canUndo: true, restSeconds };
}

/** A row voice may fill: not ticked, and not a warm-up the person planned. */
function isFree(s: WorkoutSet): boolean {
  return !s.done && s.type !== "warmup";
}

/** Reads "Flat barbell bench, 60 kg × 8. Set 2." and sounds like "…, 60 kilos, 8 reps. Set 2." */
function describe(row: WorkoutExercise, setIds: string[], unit: Unit, reply: VoiceText): Reply {
  const sets = row.sets.filter((s) => setIds.includes(s.id));
  const reps = (s: WorkoutSet) => plural(s.reps ?? 0, "rep");
  return {
    message: summarise(row, sets, reply, (s) => {
      const weight = s.weightKg === null ? "" : formatWeight(s.weightKg, unit);
      if (!s.done) return weight;
      return weight ? `${weight} × ${s.reps}` : reps(s);
    }),
    speech: summarise(row, sets, reply, (s) => {
      const weight = s.weightKg === null ? "" : reply.spokenWeight(formatNumber(toDisplayWeight(s.weightKg, unit)), unit);
      return [weight, s.done ? reps(s) : ""].filter(Boolean).join(", ");
    }),
  };
}

/** @param detail puts one set's weight and reps into words */
function summarise(row: WorkoutExercise, sets: WorkoutSet[], reply: VoiceText, detail: (s: WorkoutSet) => string): string {
  const { name } = exerciseById(row.exerciseId);
  const details = sets.map(detail);
  const allSame = details.every((d) => d === details[0]);
  const text = allSame ? details[0]! : details.join(", ");
  const parts = [name, sets.length > 1 && allSame ? plural(sets.length, "set") : "", text].filter(Boolean).join(", ");
  const total = row.sets.filter(countsAsSet).length;
  if (!sets.every((s) => s.done)) return `${parts}.`;
  return sets.length > 1 ? `${parts}. ${reply.setsDone(total)}` : `${parts}. Set ${total}.`;
}

function fix(start: Workout, history: VoiceEntry[], action: FixLast, unit: Unit, text: VoiceText): VoiceResult {
  const entry = history.at(-1);
  const row = start.exercises.find((e) => e.id === entry?.last.exerciseRowId);
  // Sets the person deleted by hand since then are simply left out.
  const existing = row?.sets.filter((s) => entry!.last.setIds.includes(s.id)) ?? [];
  if (!entry || !row || existing.length === 0) throw new CannotDo(text.nothingToChange);
  if (action.exercise_id !== null && action.exercise_id !== row.exerciseId) {
    throw new CannotDo(text.otherExercise);
  }
  const kind = exerciseKind(row.exerciseId);
  if (kind === "reps" && action.reps === null && action.sets === null) {
    throw new CannotDo(text.noWeightToChange(exerciseById(row.exerciseId).name));
  }

  const changes: SetChange[] = [];
  let sets = [...row.sets];
  const targets = action.which === "last_set" ? existing.slice(-1) : existing;
  for (const before of targets) {
    const after: WorkoutSet = {
      ...before,
      weightKg: kind === "reps" ? null : (action.weight_kg ?? before.weightKg),
      reps: action.reps ?? before.reps,
      done: before.done || action.reps !== null,
    };
    changes.push({ exerciseRowId: row.id, setId: before.id, before, after, index: sets.indexOf(before) });
    sets = sets.map((s) => (s.id === before.id ? after : s));
  }

  let setIds = existing.map((s) => s.id);
  if (action.sets !== null && action.which === "all") {
    const model = sets.find((s) => s.id === setIds.at(-1))!;
    while (setIds.length < action.sets) {
      const added = { ...model, id: newId() };
      const index = sets.findIndex((s) => s.id === setIds.at(-1)) + 1;
      sets.splice(index, 0, added);
      changes.push({ exerciseRowId: row.id, setId: added.id, before: null, after: added, index });
      setIds.push(added.id);
    }
    while (setIds.length > action.sets) {
      const id = setIds.at(-1)!;
      const index = sets.findIndex((s) => s.id === id);
      changes.push({ exerciseRowId: row.id, setId: id, before: sets[index]!, after: null, index });
      sets.splice(index, 1);
      setIds = setIds.slice(0, -1);
    }
  }

  const fixed = { ...row, sets };
  const newlyDone = changes.some((c) => c.after?.done && !c.before?.done);
  const needsReps = sets.some((s) => setIds.includes(s.id) && !s.done);
  const next: VoiceEntry = { workoutId: start.id, changes, addedRows: [], last: { ...entry.last, setIds }, needsReps };
  return {
    ok: true,
    workout: replaceRow(start, fixed),
    history: [...history, next],
    ...join([same(text.okay), describe(fixed, setIds, unit, text), ...(needsReps ? [same(text.howManyReps)] : [])]),
    asking: needsReps,
    canUndo: true,
    restSeconds: newlyDone ? row.restSeconds : 0,
  };
}

/**
 * Reverses the last voice change, newest step first. Anything the person edited
 * by hand in other sets stays as it is.
 */
function undo(start: Workout, history: VoiceEntry[], text: VoiceText): VoiceResult {
  const entry = history.at(-1);
  if (!entry) throw new CannotDo(text.nothingToUndo);
  let exercises = start.exercises;
  for (const change of [...entry.changes].reverse()) {
    exercises = exercises.map((row) => {
      if (row.id !== change.exerciseRowId) return row;
      const sets = [...row.sets];
      const at = sets.findIndex((s) => s.id === change.setId);
      if (at >= 0 && change.before) sets[at] = change.before;
      else if (at >= 0) sets.splice(at, 1);
      else if (change.before && !change.after) sets.splice(change.index, 0, change.before);
      return { ...row, sets };
    });
  }
  // An exercise that voice added goes away, unless the person has used it since.
  exercises = exercises.filter((e) => !entry.addedRows.includes(e.id) || e.sets.length > 0 || e.notes !== "");
  const rest = history.slice(0, -1);
  const name = exerciseById(entry.last.exerciseId).name;
  // Undoing a correction leaves the set there, so "removed" would be untrue.
  const stillThere = exercises.some((e) => e.sets.some((s) => s.done && entry.last.setIds.includes(s.id)));
  // The sentence before may have left a set waiting for its reps. Say so, because
  // the next number the person says goes there.
  const waiting = rest.at(-1)?.needsReps ? rest.at(-1)!.last.exerciseId : null;
  return {
    ok: true,
    workout: { ...start, exercises },
    history: rest,
    ...same(`${stillThere ? text.putBack : text.removed}: ${name}.${waiting ? ` ${exerciseById(waiting).name}: ${text.howManyReps}` : ""}`),
    asking: waiting !== null,
    canUndo: rest.length > 0,
    restSeconds: 0,
  };
}

/** The Undo button does the same as saying "hata do". */
export function undoVoice(workout: Workout, history: VoiceEntry[], lang: ReplyLang = "en"): VoiceResult {
  return applyVoice(workout, history, [{ type: "undo_last" }], { unit: "kg", defaultRestSeconds: 0 }, lang);
}

/** Asks Inko to stop listening, in hands-free mode. */
const STOP_WORDS = /\bstop (listening|hands.?free|inko)\b|hands.?free (off|बंद|ఆపు|ఆఫ్)|सुनना बंद|వినడం ఆపు/i;
export const wantsToStop = (transcript: string) => STOP_WORDS.test(transcript);

/**
 * A warning when voice added an exercise that loads an injured part. It isn't
 * repeated for the next sets of the same exercise.
 *
 * @returns null if there is nothing to warn about
 */
export function voiceCaution(before: Workout, after: Workout, injuries: readonly BodyArea[], lang: ReplyLang): string | null {
  const known = new Set(before.exercises.map((e) => e.exerciseId));
  const text = VOICE_TEXT[lang];
  const cautions = [...new Set(after.exercises.map((e) => e.exerciseId))]
    .filter((id) => !known.has(id))
    .flatMap((id) => {
      const hit = injuriesHit(id, injuries);
      return hit.length ? [text.injuryCaution(exerciseById(id).name, spokenAreas(hit, lang))] : [];
    });
  return cautions.length ? cautions.join(" ") : null;
}

export const spokenAreas = (areas: readonly BodyArea[], lang: ReplyLang) => areas.map((a) => VOICE_TEXT[lang].areas[a]).join(", ");
