/**
 * Turns what Inko understood into changes to the workout in progress.
 *
 * Plain functions: no screens, no network and no storage, so every rule can be
 * tested. The server has already checked that each number was really said.
 *
 * Two rules matter most here:
 * 1. A set is ticked only if the person said the reps, and it has a weight if it needs
 *    one. A routine shows planned reps in the row, but a plan isn't what they did.
 * 2. One sentence is one change. If part of it can't be done, nothing is saved.
 */
import type { Action, CommandContext, FixLast, LogSets, SetGoal } from "@inko/shared";
import { exerciseById, exerciseKind, isCustom } from "./exercises";
import { formatNumber, formatSeconds, formatWeight, toDisplayWeight } from "./format";
import { newId } from "./id";
import { injuriesHit, type BodyArea } from "./injuries";
import { VOICE_TEXT, type ReplyLang, type VoiceText } from "./voiceText";
import type { Profile, Unit, Workout, WorkoutExercise, WorkoutSet } from "./types";

/** What Inko needs before it can tick a set. */
type Asked = "reps" | "weight" | null;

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
  /** The number Inko asked for after this sentence. `waitingFor` says if it still needs it. */
  asked: Asked;
  /** Set when this moved sets out of another exercise ("no, incline bench"), so undo can name it. */
  movedFrom?: string;
  /** Set when this was about a goal, not about sets that were done. "No, 10 reps" doesn't change it. */
  goal?: { weeklyBefore?: number };
  /** Exercises this took out because the move left them empty, with their place in the workout. */
  removedRows?: { row: WorkoutExercise; index: number }[];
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
  | ({ ok: true; workout: Workout; history: VoiceEntry[]; asking: boolean; canUndo: boolean; restSeconds: number; /** The new weekly goal, if it changed. */ weeklyGoal?: number } & Reply)
  | ({ ok: false } & Reply);

export type VoiceSettings = Pick<Profile, "unit" | "defaultRestSeconds"> & Partial<Pick<Profile, "weeklyGoal">>;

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

/** True if a set of this exercise can't be ticked yet. Pull-ups and dips are often done with no added weight. */
const lacksWeight = (exerciseId: string, weightKg: number | null) =>
  weightKg === null && exerciseKind(exerciseId) === "weight_reps" && !exerciseById(exerciseId).bodyweight;

/**
 * What Inko is still waiting for. It looks at the workout as it is now: someone who
 * types the number and ticks the set by hand has answered. Before this check, their
 * next set was taken as the answer and replaced the one they had just done.
 */
function waitingFor(workout: Workout, entry: VoiceEntry | undefined): Asked {
  if (!entry?.asked) return null;
  const row = workout.exercises.find((e) => e.id === entry.last.exerciseRowId);
  const open = row?.sets.filter((s) => entry.last.setIds.includes(s.id) && !s.done) ?? [];
  if (open.length === 0) return null;
  return entry.asked === "weight" && !open.some((s) => lacksWeight(row!.exerciseId, s.weightKg)) ? null : entry.asked;
}

/** The last thing said about a set. Goals are left out: they were never done. */
const lastSets = (history: VoiceEntry[]) => history.findLast((h) => !h.goal);

/** The question for a missing number. */
const question = (asked: Asked, unit: Unit, text: VoiceText) => (asked === "weight" ? text.howManyWeight(unit) : text.howManyReps);

/**
 * What the server needs to know to understand the next sentence.
 *
 * @param openExerciseId the exercise on the screen, so nobody has to name it. Null on the last page
 * @param unit the person's unit, for a weight said without one
 * @param askedExercise true if Inko just asked which exercise the last one should be
 */
export function voiceContext(
  workout: Workout,
  history: VoiceEntry[],
  openExerciseId: string | null = null,
  unit: Unit = "kg",
  askedExercise = false,
): CommandContext {
  const sets = new Map<string, number>();
  for (const e of workout.exercises) {
    // The server knows only the built-in exercises and refuses a request with any other id.
    if (isCustom(e.exerciseId)) continue;
    const n = e.sets.filter((s) => s.done).length;
    if (n > 0) sets.set(e.exerciseId, (sets.get(e.exerciseId) ?? 0) + n);
  }
  const entry = lastSets(history.filter((h) => h.workoutId === workout.id));
  return {
    today: [...sets].slice(0, 50).map(([exercise_id, n]) => ({ exercise_id, sets: n })),
    goals: [],
    last_command: entry && !isCustom(entry.last.exerciseId) ? { exercise_id: entry.last.exerciseId, sets_added: entry.last.setIds.length } : null,
    inko_just_asked: askedExercise && entry ? "exercise" : waitingFor(workout, entry),
    open_exercise: openExerciseId !== null && isCustom(openExerciseId) ? "custom" : openExerciseId,
    unit,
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

    if (first.type === "log_sets") {
      const logs = actions.filter((a) => a.type === "log_sets");
      if (logs.length === actions.length) return log(workout, mine, logs, settings, text);
    }
    if (actions.length > 1) throw new CannotDo(text.oneChange);
    if (first.type === "set_goal") return setGoal(workout, mine, first, settings, text);
    // Summaries change nothing, so the voice bar answers them (history.ts).
    if (first.type === "get_summary") throw new CannotDo(text.problems.not_understood);
    if (first.type === "fix_last") return fix(workout, mine, first, settings, text);
    return undo(workout, mine, settings.unit, text);
  } catch (e) {
    if (e instanceof CannotDo) return { ok: false, ...same(e.message) };
    throw e;
  }
}

/** "Mera goal 5 sets of squats hai" makes room for five sets. "Hafte mein 4 din" changes the weekly goal. */
function setGoal(start: Workout, history: VoiceEntry[], action: SetGoal, settings: VoiceSettings, text: VoiceText): VoiceResult {
  const result = { ok: true as const, asking: false, canUndo: true, restSeconds: 0 };
  const base = { workoutId: start.id, addedRows: [], last: { exerciseId: "", exerciseRowId: "", setIds: [] }, asked: null };
  if (action.kind === "week_days") {
    const entry: VoiceEntry = { ...base, changes: [], goal: { weeklyBefore: settings.weeklyGoal } };
    return { ...result, workout: start, history: [...history, entry], weeklyGoal: action.target, ...same(text.goalWeek(action.target)) };
  }

  const { name } = exerciseById(action.exercise_id);
  const planned = start.exercises.filter((e) => e.exerciseId === action.exercise_id);
  // Someone may have it twice in a workout. The goal is for all of it, and changes go to the last one.
  const total = planned.flatMap((e) => e.sets.filter((s) => s.type !== "warmup"));
  const done = total.filter((s) => s.done).length;
  if (done >= action.target) throw new CannotDo(text.goalDone(name, done));
  let row = planned.at(-1);
  const isNew = !row;
  row ??= { id: newId(), exerciseId: action.exercise_id, restSeconds: settings.defaultRestSeconds, notes: "", sets: [] };

  const sets = [...row.sets];
  const changes: SetChange[] = [];
  const change = (index: number, before: WorkoutSet | null, after: WorkoutSet | null) =>
    changes.push({ exerciseRowId: row!.id, setId: (before ?? after)!.id, before, after, index });
  for (let n = total.length; n < action.target; n++) {
    const like = sets.findLast((s) => s.type !== "warmup");
    const added: WorkoutSet = { id: newId(), type: "normal", weightKg: null, reps: null, seconds: null, done: false, ...(like?.goal ? { goal: like.goal } : {}) };
    change(sets.length, null, added);
    sets.push(added);
  }
  for (let n = total.length; n > action.target; n--) {
    const index = sets.findLastIndex(isFree);
    if (index < 0) break;
    change(index, sets[index]!, null);
    sets.splice(index, 1);
  }
  const fixed = { ...row, sets };
  const workout = isNew ? { ...start, exercises: [...start.exercises, fixed] } : replaceRow(start, fixed);
  const entry: VoiceEntry = {
    ...base,
    changes,
    addedRows: isNew ? [row.id] : [],
    last: { exerciseId: action.exercise_id, exerciseRowId: row.id, setIds: [] },
    goal: {},
  };
  return { ...result, workout, history: [...history, entry], ...same(text.goalSets(name, action.target)) };
}

/**
 * "Same again": the last finished set once more, with the same weight and reps.
 *
 * Which exercise: the one on the screen, or if nothing is done there yet, the last one
 * said by voice. The page turns by itself after the last planned set, and "same again"
 * then still means that one. Then the one before the page, for people who tapped.
 *
 * It copies the numbers itself instead of using `log`, so it also works for the person's
 * own exercises and for times.
 *
 * @param openExerciseId the exercise on the screen, or null on the last page
 */
export function repeatLast(start: Workout, history: VoiceEntry[], openExerciseId: string | null, { unit }: VoiceSettings, lang: ReplyLang = "en"): VoiceResult {
  const text = VOICE_TEXT[lang];
  const mine = history.filter((h) => h.workoutId === start.id);
  const lastDone = (e: WorkoutExercise | undefined) => e?.sets.findLast((s) => s.done);
  const page = start.exercises.findIndex((e) => e.exerciseId === openExerciseId);
  const before = page < 0 ? start.exercises : start.exercises.slice(0, page);
  const row = [
    start.exercises[page],
    start.exercises.find((e) => e.id === lastSets(mine)?.last.exerciseRowId),
    ...[...before].reverse(),
  ].find((e) => lastDone(e));
  const model = lastDone(row);
  if (!row || !model) return { ok: false, ...same(text.nothingToRepeat) };

  const sets = [...row.sets];
  const free = sets.findIndex(isFree);
  const index = free < 0 ? sets.length : free;
  const old = sets[free] ?? null;
  const { weightKg, reps, seconds } = model;
  const added: WorkoutSet = { ...(old ?? { id: newId(), type: model.type }), weightKg, reps, seconds, done: true };
  sets[index] = added;
  const filled = { ...row, sets };
  const entry: VoiceEntry = {
    workoutId: start.id,
    changes: [{ exerciseRowId: row.id, setId: added.id, before: old, after: added, index }],
    addedRows: [],
    last: { exerciseId: row.exerciseId, exerciseRowId: row.id, setIds: [added.id] },
    asked: null,
  };
  return {
    ok: true,
    workout: replaceRow(start, filled),
    history: [...history, entry],
    ...describe(filled, [added.id], unit, text),
    asking: false,
    canUndo: true,
    restSeconds: row.restSeconds,
  };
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
  let asked: Asked = null;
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
    let missing: Asked = null;
    for (const said of wanted) {
      const sets: WorkoutSet[] = [...row.sets];
      const free = sets.findIndex(canFill);
      const index = free < 0 ? sets.length : free;
      const before = sets[free] ?? null;
      const base = before ?? { id: newId(), type: "normal" as const, weightKg: null, reps: null, seconds: null, done: false };
      const filled = {
        // A weight already in the row, or its goal, is on screen and is what they planned to
        // lift, so it stays unless they said another one.
        weightKg: kind === "reps" ? null : (said.weight_kg ?? base.weightKg ?? base.goal?.weightKg ?? null),
        reps: said.reps ?? base.reps,
      };
      const lacks: Asked = said.reps === null ? "reps" : lacksWeight(action.exercise_id, filled.weightKg) ? "weight" : null;
      const after: WorkoutSet = { ...base, ...filled, done: lacks === null };
      // Reps first, if one set lacks each. The answer to one leads to the other.
      if (lacks !== null) missing = missing === "reps" ? missing : lacks;
      else restSeconds = row.restSeconds;
      sets[index] = after;
      row = { ...row, sets };
      changes.push({ exerciseRowId: row.id, setId: after.id, before, after, index });
      setIds.push(after.id);
      used.add(after.id);
    }
    workout = replaceRow(workout, row);
    // In "bench 8 reps, then pull-ups 10", only bench lacks something, so the answer goes there.
    if (missing !== null || asked === null) {
      last = { exerciseId: action.exercise_id, exerciseRowId: row.id, setIds };
      asked = missing;
    }
    replies.push(describe(row, setIds, unit, text, missing));
    if (kind === "reps" && action.groups.some((g) => g.weight_kg !== null)) {
      replies.push(same(text.weightNotSaved(name)));
    }
  }

  const entry: VoiceEntry = { workoutId: workout.id, changes, addedRows, last: last!, asked };
  if (asked !== null) {
    const { name } = exerciseById(last!.exerciseId);
    replies.push(same(logs.length > 1 ? `${name}: ${question(asked, unit, text)}` : question(asked, unit, text)));
  }
  return { ok: true, workout, history: [...history, entry], ...join(replies), asking: asked !== null, canUndo: true, restSeconds };
}

/** A row voice may fill: not ticked, and not a warm-up the person planned. */
function isFree(s: WorkoutSet): boolean {
  return !s.done && s.type !== "warmup";
}

/**
 * Reads "Flat barbell bench, 60 kg × 8. Set 2." and sounds like "…, 60 kilos, 8 reps. Set 2."
 *
 * @param asked what is still missing. Planned reps are left out while the real ones are
 */
function describe(row: WorkoutExercise, setIds: string[], unit: Unit, reply: VoiceText, asked: Asked = null): Reply {
  const sets = row.sets.filter((s) => setIds.includes(s.id));
  const reps = (s: WorkoutSet) => (s.reps === null && s.seconds !== null ? formatSeconds(s.seconds) : plural(s.reps ?? 0, "rep"));
  return {
    message: summarise(row, sets, reply, (s) => {
      const weight = s.weightKg === null ? "" : formatWeight(s.weightKg, unit);
      if (!s.done && asked !== "weight") return weight;
      return weight ? `${weight} × ${s.reps}` : reps(s);
    }),
    speech: summarise(row, sets, reply, (s) => {
      const weight = s.weightKg === null ? "" : reply.spokenWeight(formatNumber(toDisplayWeight(s.weightKg, unit)), unit);
      return [weight, s.done || asked === "weight" ? reps(s) : ""].filter(Boolean).join(", ");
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

function fix(start: Workout, history: VoiceEntry[], action: FixLast, settings: VoiceSettings, text: VoiceText): VoiceResult {
  const { unit } = settings;
  const entry = lastSets(history);
  const row = start.exercises.find((e) => e.id === entry?.last.exerciseRowId);
  // Sets the person deleted by hand since then are simply left out.
  const existing = row?.sets.filter((s) => entry!.last.setIds.includes(s.id)) ?? [];
  if (!entry || !row || existing.length === 0) throw new CannotDo(text.nothingToChange);
  if (action.exercise_id !== null && action.exercise_id !== row.exerciseId) {
    const wrong = action.which === "last_set" ? existing.slice(-1) : existing;
    return move(start, history, entry, row, wrong, { ...action, exercise_id: action.exercise_id }, settings, text);
  }
  const kind = exerciseKind(row.exerciseId);
  if (kind === "reps" && action.reps === null && action.sets === null) {
    throw new CannotDo(text.noWeightToChange(exerciseById(row.exerciseId).name));
  }

  const waiting = waitingFor(start, entry);
  const changes: SetChange[] = [];
  let sets = [...row.sets];
  // An answer is for the sets that wait for it, not for one ticked by hand since.
  const answered = waiting !== null && action.sets === null ? existing.filter((s) => !s.done) : existing;
  const targets = action.which === "last_set" ? existing.slice(-1) : answered;
  for (const before of targets) {
    const weightKg = kind === "reps" ? null : (action.weight_kg ?? before.weightKg);
    // Inko asks for the weight only once it has the reps.
    const hasReps = action.reps !== null || waiting === "weight";
    const after: WorkoutSet = {
      ...before,
      weightKg,
      reps: action.reps ?? before.reps,
      done: before.done || (hasReps && !lacksWeight(row.exerciseId, weightKg)),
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
  const unfinished = sets.some((s) => setIds.includes(s.id) && !s.done);
  const asked: Asked = !unfinished ? null : action.reps !== null || waiting === "weight" ? "weight" : "reps";
  const next: VoiceEntry = { workoutId: start.id, changes, addedRows: [], last: { ...entry.last, setIds }, asked };
  return {
    ok: true,
    workout: replaceRow(start, fixed),
    history: [...history, next],
    ...join([same(text.okay), describe(fixed, setIds, unit, text, asked), ...(asked ? [same(question(asked, unit, text))] : [])]),
    asking: asked !== null,
    canUndo: true,
    restSeconds: newlyDone ? row.restSeconds : 0,
  };
}

/**
 * Moves the last entry to the right exercise: "no, incline bench".
 *
 * It takes the sets back out of the wrong exercise, then logs them again under the right
 * one. Logging already knows how to fill a planned row, add a missing exercise and ask for
 * a weight, so a moved set ends up exactly as if it had been heard right the first time.
 * Both steps are one entry, so one Undo puts everything back.
 *
 * @param entry the last thing said by voice
 * @param from the exercise it is in now
 * @param sets its sets that are still there
 * @param action the right exercise, and any number that changes too
 */
function move(
  start: Workout,
  history: VoiceEntry[],
  entry: VoiceEntry,
  from: WorkoutExercise,
  sets: WorkoutSet[],
  action: FixLast & { exercise_id: string },
  settings: VoiceSettings,
  text: VoiceText,
): VoiceResult {
  const changes: SetChange[] = [];
  const left = [...from.sets];
  for (const set of sets) {
    const index = left.findIndex((s) => s.id === set.id);
    // How the row was before voice first touched it: a planned set gets its plan back, and
    // one that voice added goes away.
    const planned = history.flatMap((h) => h.changes).find((c) => c.setId === set.id)?.before ?? null;
    if (planned) left[index] = planned;
    else left.splice(index, 1);
    changes.push({ exerciseRowId: from.id, setId: set.id, before: set, after: planned, index });
  }
  // The wrong exercise goes too, if voice added it and nothing else is in it.
  const addedByVoice = history.some((h) => h.addedRows.includes(from.id));
  const gone = addedByVoice && left.length === 0 && from.notes === "";
  const at = start.exercises.findIndex((e) => e.id === from.id);
  const without = gone
    ? { ...start, exercises: start.exercises.filter((e) => e.id !== from.id) }
    : replaceRow(start, { ...from, sets: left });

  // Reps that Inko was still waiting for were never said, so they mustn't be saved as done.
  const waiting = waitingFor(start, entry);
  const groups = sets.map((s) => ({
    sets: 1,
    reps: action.reps ?? (s.done || waiting === "weight" ? s.reps : null),
    weight_kg: action.weight_kg ?? s.weightKg,
  }));
  // Pull-ups have no weight box. The weight was for the wrong exercise, so it's dropped quietly.
  const noWeight = exerciseKind(action.exercise_id) === "reps" && action.weight_kg === null;
  const logged = log(
    without,
    [],
    [{ type: "log_sets", exercise_id: action.exercise_id, mode: "add", groups: noWeight ? groups.map((g) => ({ ...g, weight_kg: null })) : groups }],
    settings,
    text,
  );
  if (!logged.ok) return logged;
  const added = logged.history[0]!;
  const moved: VoiceEntry = {
    ...added,
    changes: [...changes, ...added.changes],
    movedFrom: from.exerciseId,
    ...(gone ? { removedRows: [{ row: { ...from, sets: [] }, index: at }] } : {}),
  };
  const wasDone = sets.every((s) => s.done);
  return {
    ...logged,
    ...join([same(text.exerciseChanged), logged]),
    history: [...history, moved],
    // The rest after this set is running already.
    restSeconds: wasDone ? 0 : logged.restSeconds,
  };
}

/**
 * Reverses the last voice change, newest step first. Anything the person edited
 * by hand in other sets stays as it is.
 */
function undo(start: Workout, history: VoiceEntry[], unit: Unit, text: VoiceText): VoiceResult {
  const entry = history.at(-1);
  if (!entry) throw new CannotDo(text.nothingToUndo);
  if (entry.goal?.weeklyBefore !== undefined) {
    const left = history.slice(0, -1);
    return { ok: true, workout: start, history: left, ...same(`${text.putBack}.`), asking: false, canUndo: left.length > 0, restSeconds: 0, weeklyGoal: entry.goal.weeklyBefore };
  }
  let exercises = [...start.exercises];
  // First the exercises a move took out, so their sets have somewhere to go.
  for (const { row, index } of entry.removedRows ?? []) exercises.splice(index, 0, row);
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
  const name = exerciseById(entry.movedFrom ?? entry.last.exerciseId).name;
  // Undoing a correction leaves the set there, so "removed" would be untrue.
  const stillThere = entry.movedFrom !== undefined || entry.goal !== undefined || exercises.some((e) => e.sets.some((s) => s.done && entry.last.setIds.includes(s.id)));
  // The sentence before may have left a set waiting for a number. Say so, because
  // the next number the person says goes there.
  const waiting = waitingFor({ ...start, exercises }, lastSets(rest));
  return {
    ok: true,
    workout: { ...start, exercises },
    history: rest,
    ...same(`${stillThere ? text.putBack : text.removed}: ${name}.${waiting ? ` ${exerciseById(lastSets(rest)!.last.exerciseId).name}: ${question(waiting, unit, text)}` : ""}`),
    asking: waiting !== null,
    canUndo: rest.length > 0,
    restSeconds: 0,
  };
}

/** The Undo button does the same as saying "hata do". */
export function undoVoice(workout: Workout, history: VoiceEntry[], lang: ReplyLang = "en", unit: Unit = "kg"): VoiceResult {
  return applyVoice(workout, history, [{ type: "undo_last" }], { unit, defaultRestSeconds: 0 }, lang);
}

/** Asks Inko to stop listening, in hands-free mode. */
const STOP_WORDS =
  /\bstop (listening|hands.?free|inko)\b|hands.?free (off|बंद|ఆపు|ఆఫ్|நிறுத்து|ஆஃப்|ನಿಲ್ಲಿಸು|ಆಫ್|നിർത്ത|ഓഫ്|বন্ধ|অফ|ઑફ|અફ|બંધ|ਬੰਦ|ਆਫ|ବନ୍ଦ|ଅଫ୍)|सुनना बंद|ऐकणं बंद|ऐकणे बंद|వినడం ఆపు|கேட்பதை நிறுத்து|கேட்கிறதை நிறுத்து|ಕೇಳೋದು ನಿಲ್ಲಿಸು|ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸು|കേൾക്കുന്നത് നിർത്ത|শোনা বন্ধ|સાંભળવાનું બંધ|ਸੁਣਨਾ ਬੰਦ|ଶୁଣିବା ବନ୍ଦ/i;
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
