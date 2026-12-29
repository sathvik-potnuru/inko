/**
 * Works out the answer to a question about past workouts, with everything its pop-up
 * shows: the main number, a few more, a chart, and the workouts it came from. People can
 * check an answer when they see its rows, and tap one to open it.
 *
 * All of it comes from the workouts on this phone.
 */
import type { MuscleGroup, PastPeriod, PastQuestion } from "@inko/shared";
import { exerciseById, exerciseKind, MUSCLE_GROUPS, MUSCLE_LABEL } from "./exercises";
import { formatDuration, formatNumber, formatSeconds, formatThousands, formatVolume, formatWeight, monthName, toDisplayWeight } from "./format";
import { answer, better, daysBetween, inSpan, showSet, spanOf, summary, withActive, type Answer, type Span } from "./history";
import { allPRs, bestsOf, dayKey, doneSets, estimatedMax, exerciseHistory, exercisesDone, finished, groupPRs, muscleSets, PR_LABEL, formatPR, setVolume, trainedDays, TREND_DAYS, weeklyTotals, workoutDurationSeconds } from "./stats";
import type { Unit, Workout, WorkoutSet } from "./types";
import type { VoiceText } from "./voiceText";

/** What an answer is worked out from. */
export interface AskData {
  workouts: Workout[];
  active: Workout | null;
  weeklyGoal: number;
  unit: Unit;
}

export interface Row {
  key: string;
  title: string;
  sub: string;
  value?: string;
  /** Shows its equipment. */
  exerciseId?: string;
  href: string;
}

export interface Details {
  /** The answer in a few characters: "85 kg × 8", "3 days ago". */
  big: string;
  /** What it's about and when, so a misheard question is easy to notice. */
  small: string;
  /** The answer as sentences, when it says more than the number. */
  note?: string;
  /** Better than before, so the number is green. */
  up?: boolean;
  tiles: { label: string; value: string }[];
  bars?: { title: string; values: number[]; labels: string[]; start: number; format: (n: number) => string };
  line?: { title: string; points: number[]; format: (n: number) => string };
  rowsTitle: string;
  rows: Row[];
  more?: { label: string; href: string };
}

export type Found = Answer & { details: Details | null };

/** More rows than this hide the answer. The rest is one tap away. */
const MOST_ROWS = 6;
const WEEKS = 8;
const PERIOD_LABEL: Partial<Record<string, string>> = {
  any: "All time", today: "Today", yesterday: "Yesterday", week: "This week", last_week: "Last week",
  month: "This month", last_month: "Last month", year: "This year", last_year: "Last year",
};

const plural = (n: number, one: string) => `${formatThousands(n)} ${one}${n === 1 ? "" : "s"}`;
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const shortDay = (key: string) => `${Number(key.slice(8))} ${monthName(Number(key.slice(5, 7)) - 1)}`;

/** "Last week, 21 to 27 Dec". */
export function periodLabel(period: PastPeriod, span: Span): string {
  if (typeof period === "object") return `Last ${plural(period.days, "day")}`;
  if (typeof period === "number") return `${monthName(period - 1)} ${span.from.slice(0, 4)}`;
  const name = PERIOD_LABEL[period] ?? capital(period);
  if (period === "week" || period === "last_week") return `${name}, ${shortDay(span.from)} to ${shortDay(span.to)}`;
  if (span.from === span.to) return `${name}, ${shortDay(span.from)}`;
  return name;
}

/**
 * @param question what the server understood, or what an example means
 * @param text the words for the sentence that is read aloud
 */
export function lookUp(question: PastQuestion, data: AskData, text: VoiceText, now = new Date()): Found {
  const { unit } = data;
  const all = withActive(data.workouts, data.active, now).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const span = spanOf(question.period, now);
  const when = periodLabel(question.period, span);
  const { exercise, muscle } = question;
  const topic = exercise ? exerciseById(exercise).name : muscle ? MUSCLE_LABEL[muscle] : null;
  const ago = (w: Workout) => text.daysAgo(daysBetween(w.startedAt, now));
  const agoShown = (w: Workout) => capital(shownAgo(daysBetween(w.startedAt, now)));

  const matches = (id: string) => (exercise ? id === exercise : !muscle || exerciseById(id).muscleGroup === muscle);
  const exercisesIn = (w: Workout) => w.exercises.filter((e) => matches(e.exerciseId) && doneSets(e.sets).length > 0);
  const setsIn = (w: Workout) => exercisesIn(w).reduce((n, e) => n + doneSets(e.sets).length, 0);
  const volumeIn = (w: Workout) => exercisesIn(w).reduce((n, e) => n + doneSets(e.sets).reduce((v, s) => v + setVolume(s), 0), 0);
  const about = all.filter((w) => setsIn(w) > 0);
  const found = about.filter(inSpan(span));

  const workoutRow = (w: Workout): Row => ({
    key: w.id,
    title: w.name,
    sub: `${agoShown(w)} · ${plural(setsIn(w), "set")}`,
    value: volumeIn(w) > 0 ? formatVolume(volumeIn(w), unit) : undefined,
    // The one in progress has no page of its own yet.
    href: data.workouts.some((x) => x.id === w.id) ? `/history/${w.id}` : "/workout",
  });
  const exerciseRow = (w: Workout, e: Workout["exercises"][number]): Row => ({
    key: e.id,
    title: exerciseById(e.exerciseId).name,
    sub: listSets(doneSets(e.sets), e.exerciseId, unit),
    exerciseId: e.exerciseId,
    href: `/exercise/${e.exerciseId}`,
  });
  const seeAll = { label: "See all workouts", href: muscle ? `/history?muscle=${muscle}` : "/history" };

  // These two look at every muscle or exercise, so an empty period isn't "nothing found" for them.
  if (question.about === "neglected" && all.length > 0) return neglected(all, now, text);
  const inShort = question.about === "summary" && !topic && (question.period === "any" || question.period === "week" || question.period === "today");
  if (found.length === 0 && !(inShort && all.length > 0)) {
    const last = about[0];
    return {
      ok: false,
      message: text.nothingFound,
      speech: text.nothingFound,
      details: {
        big: last ? "None" : "Nothing yet",
        small: [topic, when].filter(Boolean).join(" · "),
        tiles: [],
        rowsTitle: "Last time",
        rows: last ? [workoutRow(last)] : [],
      },
    };
  }

  const say = (message: string, details: Details, speech = message): Found => ({ ok: true, message, speech, details });
  const latest = found[0]!;
  const sum = (list: Workout[], of: (w: Workout) => number) => list.reduce((n, w) => n + of(w), 0);
  const days = trainedDays(found).size;
  const sets = sum(found, setsIn);
  const volume = sum(found, volumeIn);
  const volumeTile = volume > 0 ? [{ label: "Volume", value: formatVolume(volume, unit) }] : [];
  const small = [topic, when].filter(Boolean).join(" · ");

  /** One workout, with what was done in it. */
  const oneWorkout = (w: Workout, big: string, line: string, message: string, speech: string): Found =>
    say(message, {
      big,
      small: line,
      tiles: [
        { label: "Sets", value: String(setsIn(w)) },
        ...(volumeIn(w) > 0 ? [{ label: "Volume", value: formatVolume(volumeIn(w), unit) }] : []),
        // The time is for the whole workout, not for one exercise in it.
        ...(topic ? [] : [{ label: "Time", value: formatDuration(workoutDurationSeconds(w)) }]),
      ],
      rowsTitle: "What you did",
      rows: exercisesIn(w).slice(0, MOST_ROWS).map((e) => exerciseRow(w, e)),
      more: { label: "Open workout", href: workoutRow(w).href },
    }, speech);

  /** Several workouts together. */
  const overview = (big: string, message: string, more: Partial<Details> = {}, speech = message): Found =>
    say(message, {
      big,
      small,
      tiles: [{ label: "Days", value: String(days) }, { label: "Sets", value: formatThousands(sets) }, ...volumeTile],
      rowsTitle: "Workouts",
      rows: found.slice(0, MOST_ROWS).map(workoutRow),
      more: found.length > MOST_ROWS ? seeAll : undefined,
      ...more,
    }, speech);

  /** Eight weeks up to now, if they cover what was asked. */
  const weekly = (title: string, of: (w: Workout) => number, format: (n: number) => string): Details["bars"] => {
    const weeks = weeklyTotals(all, WEEKS, now);
    if (question.period !== "any" && span.from < weeks[0]!.key) return undefined;
    const values = weeks.map((week) => sum(about.filter(inSpan(spanOfWeek(week.key))), of));
    if (values.filter((v) => v > 0).length < 2) return undefined;
    const asked = weeks.findLastIndex((week) => week.key <= (span.to < dayKey(now) ? span.to : dayKey(now)));
    return { title, values, labels: weeks.map((week) => String(week.weekStart.getDate())), // Early in the week there is nothing yet, and "0 kg" says little.
      start: values[asked] ? asked : Math.max(0, asked - 1), format };
  };

  // Without a time, "how am I doing" is about this week. No workouts yet this week is an answer too.
  if (inShort) {
    const period = question.period === "today" ? "today" : "week";
    const covered = spanOf(period, now);
    const message = summary(period, data.workouts, data.active, data.weeklyGoal, text, now);
    const done = trainedDays(all.filter(inSpan(covered))).size;
    const { details } = lookUp({ ...question, about: "volume", period }, data, text, now);
    const big = period === "week" ? `${done} of ${plural(data.weeklyGoal, "day")}` : done > 0 ? "Trained" : "Not yet";
    return { ok: true, message, speech: message, details: { ...details!, big, small: periodLabel(period, covered), note: message, bars: weekly("Volume per week", volumeIn, (n) => formatVolume(n, unit)) } };
  }

  switch (question.about) {
    case "done":
    case "last": {
      // "What did I do last week?" can be several. "Show my last workout" is one.
      if (question.about === "done" && question.period !== "any" && found.length > 1) {
        return overview(plural(found.length, "workout"), `${topic ?? "Workouts"}: ${text.times(days)}`);
      }
      // "Last time" means before now, not the set done a minute ago.
      const before = found.find((w) => w.id !== data.active?.id) ?? latest;
      if (question.about === "last" && exercise) {
        const said = answer({ about: "last", exercise, muscle: null, period: question.period }, data.workouts, null, null, unit, text, now);
        const top = topSet(before, exercise);
        return { ...oneWorkout(before, agoShown(before), `${topic} · ${showSet(top, exercise, unit)}`, "", ""), ...(said.ok ? { message: said.message, speech: said.speech } : { message: `${topic}: ${ago(before)}.`, speech: `${topic}: ${ago(before)}.` }) };
      }
      const names = exercisesIn(before).slice(0, 3).map((e) => exerciseById(e.exerciseId).name).join(", ");
      const asWhen = question.about === "last";
      return oneWorkout(before, asWhen ? agoShown(before) : before.name, asWhen ? [topic, before.name].filter(Boolean).join(" · ") : `${agoShown(before)}${topic ? ` · ${topic}` : ""}`, `${topic ?? before.name}: ${ago(before)}.`, `${topic ?? names}: ${ago(before)}.`);
    }
    case "count":
      return overview(plural(days, "day"), `${topic ?? "Workouts"}: ${text.times(days)}`, { bars: weekly("Workouts per week", () => 1, (n) => plural(n, "workout")) });
    case "sets": {
      const done = countSets(found, matches);
      return overview(plural(sets, "set"), `${topic ?? "Workouts"}: ${plural(sets, "set")}.`, {
        tiles: [{ label: "Days", value: String(days) }, { label: "Exercises", value: String(done.length) }, ...volumeTile],
        bars: weekly("Sets per week", setsIn, (n) => plural(n, "set")),
        rowsTitle: "By exercise",
        rows: done.slice(0, MOST_ROWS).map(([id, n]) => ({ key: id, title: exerciseById(id).name, sub: MUSCLE_LABEL[exerciseById(id).muscleGroup], value: plural(n, "set"), exerciseId: id, href: `/exercise/${id}` })),
        more: undefined,
      });
    }
    case "volume":
      return overview(formatVolume(volume, unit), `${topic ?? "Volume"}: ${formatVolume(volume, unit)}.`, {
        tiles: [{ label: "Days", value: String(days) }, { label: "Sets", value: formatThousands(sets) }, { label: "Per workout", value: formatVolume(volume / found.length, unit) }],
        bars: weekly("Volume per week", volumeIn, (n) => formatVolume(n, unit)),
      }, `${topic ?? "Volume"}: ${text.spokenWeight(String(Math.round(toDisplayWeight(volume, unit))), unit)}.`);
    case "summary":
      return overview(plural(days, "day"), `${topic ?? "Workouts"}: ${text.times(days)}`, { bars: weekly("Volume per week", volumeIn, (n) => formatVolume(n, unit)) });
    case "best": {
      if (exercise) return bestOf(exercise, found, when, unit, text, now);
      const lifts = liftsByMax(found, matches);
      const first = lifts[0];
      if (!first) return say(`${topic ?? "Workouts"}: ${text.times(days)}`, overview(plural(days, "day"), "").details!);
      const best = bestOf(first.id, found, when, unit, text, now);
      return { ...best, details: { ...best.details!, line: undefined, rowsTitle: "Your heaviest lifts", rows: lifts.slice(0, MOST_ROWS).map(({ id, set, w }) => ({ key: id, title: exerciseById(id).name, sub: agoShown(w), value: showSet(set, id, unit), exerciseId: id, href: `/exercise/${id}` })), more: undefined } };
    }
    case "records": {
      const ids = new Set(found.map((w) => w.id));
      const groups = groupPRs(allPRs(all).filter((pr) => ids.has(pr.workoutId) && matches(pr.exerciseId)));
      const n = groups.reduce((total, g) => total + g.length, 0);
      return say(n > 0 ? `PRs: ${n}.` : text.nothingFound, {
        big: n > 0 ? plural(n, "record") : "None",
        small,
        tiles: n > 0 ? [{ label: "Exercises", value: String(new Set(groups.map((g) => g[0]!.exerciseId)).size) }, { label: "Days trained", value: String(days) }] : [],
        rowsTitle: "Newest first",
        rows: groups.slice(0, MOST_ROWS).map((g) => {
          const pr = g[0]!;
          return { key: `${pr.workoutId} ${pr.exerciseId}`, title: exerciseById(pr.exerciseId).name, sub: `${PR_LABEL[pr.kind]} · ${shownAgo(daysBetween(pr.at, now))}`, value: formatPR(pr, unit), exerciseId: pr.exerciseId, href: `/exercise/${pr.exerciseId}` };
        }),
        more: groups.length > MOST_ROWS ? { label: "See all records", href: "/records" } : undefined,
      });
    }
    default:
      return progress(question, all, span, unit, text, now);
  }
}

const spanOfWeek = (monday: string): Span => ({ from: monday, to: new Date(Date.parse(`${monday}T12:00:00Z`) + 6 * 86_400_000).toISOString().slice(0, 10) });
const shownAgo = (days: number) => (days === 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`);

/** "60 × 8, 60 × 8 kg". The unit once, so a long list stays readable. */
function listSets(sets: WorkoutSet[], id: string, unit: Unit): string {
  if (sets.every((s) => s.weightKg !== null && s.reps !== null && s.seconds === null)) {
    return `${sets.map((s) => `${formatNumber(toDisplayWeight(s.weightKg!, unit))} × ${s.reps}`).join(", ")} ${unit}`;
  }
  return sets.map((s) => showSet(s, id, unit)).join(", ");
}

/** Warm-ups aren't anyone's best, unless there is nothing else. */
function working(w: Workout, id: string): WorkoutSet[] {
  const sets = w.exercises.filter((e) => e.exerciseId === id).flatMap((e) => doneSets(e.sets));
  const real = sets.filter((s) => s.type !== "warmup");
  return real.length > 0 ? real : sets;
}
const topSet = (w: Workout, id: string) => working(w, id).reduce((a, b) => (better(b, a) > 0 ? b : a));

function countSets(workouts: Workout[], matches: (id: string) => boolean): [string, number][] {
  const counts = new Map<string, number>();
  for (const w of workouts) for (const e of w.exercises) if (matches(e.exerciseId)) counts.set(e.exerciseId, (counts.get(e.exerciseId) ?? 0) + doneSets(e.sets).length);
  return [...counts].filter(([, n]) => n > 0).sort(([, a], [, b]) => b - a);
}

/** Every exercise done with a weight, by its heaviest set. */
function liftsByMax(workouts: Workout[], matches: (id: string) => boolean) {
  const best = new Map<string, { id: string; set: WorkoutSet; w: Workout }>();
  for (const w of workouts) {
    for (const id of new Set(w.exercises.map((e) => e.exerciseId))) {
      if (!matches(id) || exerciseKind(id) !== "weight_reps" || working(w, id).length === 0) continue;
      const set = topSet(w, id);
      const before = best.get(id);
      if (set.weightKg && (!before || better(set, before.set) > 0)) best.set(id, { id, set, w });
    }
  }
  return [...best.values()].sort((a, b) => better(b.set, a.set));
}

/** The number that shows strength: estimated max, or the most reps or longest time. */
function strength(sets: WorkoutSet[], id: string): number {
  const kind = exerciseKind(id);
  return Math.max(...sets.map((s) => (kind === "reps" ? (s.reps ?? 0) : kind === "duration" ? (s.seconds ?? 0) : (estimatedMax(s.weightKg, s.reps) ?? s.weightKg ?? 0))));
}
const strengthLabel = (id: string) => ({ weight_reps: "Estimated max", reps: "Most reps", duration: "Longest time" })[exerciseKind(id)];
const showStrength = (id: string, unit: Unit) => (n: number) => {
  const kind = exerciseKind(id);
  return kind === "reps" ? plural(n, "rep") : kind === "duration" ? formatSeconds(n) : formatWeight(n, unit);
};

function strengthLine(id: string, workouts: Workout[]): number[] {
  return exerciseHistory(workouts, id).map((h) => strength(working(h.workout, id), id)).reverse();
}

const sessionRows = (id: string, workouts: Workout[], unit: Unit, now: Date): Row[] =>
  exerciseHistory(workouts, id).slice(0, MOST_ROWS - 1).map(({ workout: w, sets }) => ({
    key: w.id,
    title: capital(shownAgo(daysBetween(w.startedAt, now))),
    sub: listSets(sets, id, unit),
    value: showSet(topSet(w, id), id, unit),
    href: `/history/${w.id}`,
  }));

function bestOf(id: string, workouts: Workout[], when: string, unit: Unit, text: VoiceText, now: Date): Found {
  // The workouts are already the asked ones, so the sentence looks at all of them.
  const said = answer({ about: "best", exercise: id, muscle: null, period: "any" }, workouts, null, null, unit, text, now);
  const top = workouts.filter((w) => working(w, id).length > 0).reduce((a, b) => (better(topSet(b, id), topSet(a, id)) > 0 ? b : a));
  const bests = bestsOf(exerciseHistory(workouts, id).flatMap((h) => h.sets));
  const points = strengthLine(id, workouts);
  return {
    ...said,
    details: {
      big: showSet(topSet(top, id), id, unit),
      small: `${exerciseById(id).name} · ${shownAgo(daysBetween(top.startedAt, now))} · ${when}`,
      tiles: [
        ...(bests.bestEstimatedMaxKg ? [{ label: "Estimated max", value: formatWeight(bests.bestEstimatedMaxKg, unit) }] : []),
        ...(bests.bestSetVolumeKg ? [{ label: "Best set volume", value: formatVolume(bests.bestSetVolumeKg, unit) }] : []),
        { label: "Times done", value: String(points.length) },
      ],
      line: points.length > 1 ? { title: strengthLabel(id), points, format: showStrength(id, unit) } : undefined,
      rowsTitle: "Last times",
      rows: sessionRows(id, workouts, unit, now),
      more: { label: "Open exercise", href: `/exercise/${id}` },
    },
  };
}

/** First and latest in the asked time, or in two months if no time was named. */
function progress({ exercise, muscle, period }: PastQuestion, all: Workout[], asked: Span, unit: Unit, text: VoiceText, now: Date): Found {
  const span = period === "any" ? spanOf({ days: TREND_DAYS }, now) : asked;
  const when = period === "any" ? "Last 2 months" : periodLabel(period, span);
  const within = all.filter(inSpan(span));
  const change = (id: string) => {
    const points = strengthLine(id, within);
    return points.length > 1 ? { id, points, from: points[0]!, to: points.at(-1)!, by: points.at(-1)! - points[0]! } : null;
  };
  const signed = (id: string, by: number) => (by === 0 ? "Same" : `${by > 0 ? "+" : "−"}${showStrength(id, unit)(Math.abs(by))}`);
  const spoken = (id: string, n: number) => (exerciseKind(id) === "weight_reps" ? text.spokenWeight(formatNumber(toDisplayWeight(n, unit)), unit) : showStrength(id, unit)(n));
  const sentence = (c: NonNullable<ReturnType<typeof change>>, show: (id: string, n: number) => string) => `${exerciseById(c.id).name}: ${text.beforeNow(show(c.id, c.from), show(c.id, c.to))}`;
  const shown = (id: string, n: number) => showStrength(id, unit)(n);
  const enough = { ok: false, message: "One more workout and I can compare.", speech: "" };

  if (exercise) {
    const c = change(exercise);
    const name = exerciseById(exercise).name;
    const rows = { rowsTitle: "Last times", rows: sessionRows(exercise, period === "any" ? all : within, unit, now), more: { label: "Open exercise", href: `/exercise/${exercise}` } };
    if (!c) return { ...enough, details: { big: "Too early to say", small: `${name} · ${when}`, note: enough.message, tiles: [], ...rows } };
    return {
      ok: true,
      message: sentence(c, shown),
      speech: sentence(c, spoken),
      details: {
        big: signed(exercise, c.by),
        up: c.by > 0,
        small: `${name} · ${when}`,
        tiles: [{ label: "Before", value: shown(exercise, c.from) }, { label: "Now", value: shown(exercise, c.to) }, { label: "Times done", value: String(c.points.length) }],
        line: { title: strengthLabel(exercise), points: c.points, format: showStrength(exercise, unit) },
        ...rows,
      },
    };
  }

  const lifts = exercisesDone(within, { muscle: muscle ?? undefined }).flatMap((e) => change(e.exerciseId) ?? []);
  const small = `${muscle ? `${MUSCLE_LABEL[muscle]} · ` : ""}${when}`;
  if (lifts.length === 0) return { ...enough, details: { big: "Too early to say", small, note: enough.message, tiles: [], rowsTitle: "", rows: [] } };
  const share = (c: (typeof lifts)[number]) => (c.from > 0 ? c.by / c.from : 0);
  const sorted = [...lifts].sort((a, b) => share(b) - share(a));
  const up = lifts.filter((c) => c.by > 0).length;
  return {
    ok: true,
    message: sentence(sorted[0]!, shown),
    speech: sentence(sorted[0]!, spoken),
    details: {
      big: `${up} of ${lifts.length} going up`,
      up: up > 0,
      small,
      tiles: [{ label: "Up", value: String(up) }, { label: "Same", value: String(lifts.filter((c) => c.by === 0).length) }, { label: "Down", value: String(lifts.filter((c) => c.by < 0).length) }],
      rowsTitle: "Most improved first",
      rows: sorted.slice(0, MOST_ROWS).map((c) => ({ key: c.id, title: exerciseById(c.id).name, sub: `${shown(c.id, c.from)} → ${shown(c.id, c.to)}`, value: signed(c.id, c.by), exerciseId: c.id, href: `/exercise/${c.id}` })),
      more: { label: "Open Progress", href: "/progress" },
    },
  };
}

/** Every muscle, the one that waited longest first. Ones never trained are listed, but can't be "longest ago". */
function neglected(all: Workout[], now: Date, text: VoiceText): Found {
  const muscles = MUSCLE_GROUPS.filter((m) => m !== "cardio").map((m: MuscleGroup) => ({ m, last: finished(all).find((w) => muscleSets(w, m) > 0) ?? null }));
  const trained = muscles.filter((x) => x.last !== null).sort((a, b) => a.last!.startedAt.localeCompare(b.last!.startedAt));
  const never = muscles.filter((x) => x.last === null);
  const first = trained[0] ?? never[0]!;
  const ago = (w: Workout) => daysBetween(w.startedAt, now);
  const message = first.last ? `${MUSCLE_LABEL[first.m]}: ${text.daysAgo(ago(first.last))}.` : text.nothingFound;
  const month = new Date(now.getTime() - 30 * 86_400_000);
  const recent = finished(all).filter((w) => new Date(w.startedAt) >= month);
  return {
    ok: true,
    message,
    speech: message,
    details: {
      big: MUSCLE_LABEL[first.m],
      small: first.last ? `Waited longest · trained ${shownAgo(ago(first.last))}` : "Not trained yet",
      tiles: [],
      rowsTitle: "Longest wait first",
      rows: [...trained, ...never].slice(0, MOST_ROWS).map(({ m, last }) => ({
        key: m,
        title: MUSCLE_LABEL[m],
        sub: `${plural(recent.reduce((n, w) => n + muscleSets(w, m), 0), "set")} in 30 days`,
        value: last ? capital(shownAgo(ago(last))) : "Not yet",
        href: `/muscle/${m}`,
      })),
      more: undefined,
    },
  };
}

