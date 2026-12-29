/**
 * One exercise's sets, one row each. The current set is larger and shows its
 * goal and last time. Tapping a set's number opens its type, goal and remove.
 * The workout screen can tick sets; the routine editor plans them.
 *
 * Tapping a number opens Inko's keypad (components/Keypad.tsx).
 */
import type { ExerciseKind } from "@inko/shared";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, View, type HostInstance } from "react-native";
import { exerciseById, exerciseKind, inMinutes } from "../lib/exercises";
import { formatNumber, formatSeconds, fromDisplayWeight, toDisplayWeight } from "../lib/format";
import { goalResult, goalText, hasGoal, resultText } from "../lib/goals";
import { maxFor } from "../lib/limits";
import { guideRef } from "../lib/guideTargets";
import { suggestedNumbers } from "../lib/nextSet";
import { buzz } from "../lib/platform";
import type { PlannedSet, SetGoal, SetType, Unit, WorkoutSet } from "../lib/types";
import { colors, plate, radius, space, themedStyles } from "../theme";
import { closeKeypad, openKeypad, useKeypadEditing } from "./Keypad";
import { platesFor } from "../lib/plates";
import { SetPlates } from "./Barbell";
import { Text } from "./Text";
import { Icon } from "./ui";

type Row = PlannedSet & { done?: boolean; goal?: SetGoal | null };
type Field = "weight" | "reps" | "seconds";

const FIELDS: Record<ExerciseKind, Field[]> = {
  weight_reps: ["weight", "reps"],
  reps: ["reps"],
  duration: ["seconds"],
};

const TYPE_LABEL: Record<SetType, string> = { normal: "Normal", warmup: "Warm-up", failure: "Failure", drop: "Drop set" };
const typeColor = (type: SetType) => ({ normal: colors.text, warmup: colors.warmup, failure: colors.danger, drop: colors.drop })[type];

/**
 * Screens with a keypad provide this so the box being edited is scrolled
 * above the keypad.
 */
export const ScrollIntoViewContext = createContext<((node: HostInstance) => void) | null>(null);

type Numbers = Omit<PlannedSet, "type">;

/** One number with its unit. Tapping it opens the keypad. */
function NumberBox({ id, unit, label, value, hint, current, plan, onPress }: { id: string; unit: string; label: string; value: number | null; hint: number | null; current: boolean; plan: boolean; onPress: () => void }) {
  const editing = useKeypadEditing(id);
  const ref = useRef<HostInstance>(null);
  const scrollIntoView = useContext(ScrollIntoViewContext);
  useEffect(() => {
    if (editing && ref.current && scrollIntoView) scrollIntoView(ref.current);
  }, [editing, scrollIntoView]);
  const shown = value ?? hint;
  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value === null ? "empty" : formatNumber(value)}`}
      style={[s.box, current && s.boxCurrent, plan && s.boxPlan, editing && s.boxEditing]}
    >
      <Text style={[s.number, current && s.numberCurrent, value === null && { color: colors.textFaint }]} numberOfLines={1}>
        {shown === null ? "–" : formatNumber(shown)}
      </Text>
      <Text style={s.unit}>{unit}</Text>
    </Pressable>
  );
}

export function SetRows(props: {
  /** A stable id for these sets, such as the workout exercise's id. */
  tableId: string;
  exerciseId: string;
  rows: Row[];
  unit: Unit;
  /** Last time's sets. Only on the workout screen. */
  previous?: WorkoutSet[];
  onChange: (index: number, patch: Partial<PlannedSet>) => void;
  /** Ticks or unticks a set. Returns false when its numbers are missing. */
  onToggle?: (index: number) => boolean;
  /** Changes a set's goal. Only on the workout screen: in a routine, the numbers are the goal. */
  onGoal?: (index: number, goal: SetGoal | null) => void;
  onRemove: (index: number) => void;
  onAdd: () => void;
  /** Shown beside Add set. */
  footer?: ReactNode;
}) {
  const { tableId, exerciseId, rows, unit, previous, onToggle, onRemove, onAdd } = props;
  const [picked, setPicked] = useState<number | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const kind = exerciseKind(exerciseId);
  const fields = FIELDS[kind];
  const workout = onToggle !== undefined;
  const minutes = inMinutes(exerciseId);

  /** A set's number in one field, in the unit it's typed in. */
  const read = (row: Numbers | null | undefined, field: Field, u: Unit): number | null => {
    if (!row) return null;
    if (field === "weight") return row.weightKg === null ? null : toDisplayWeight(row.weightKg, u);
    if (field === "reps") return row.reps;
    return row.seconds !== null && minutes ? row.seconds / 60 : row.seconds;
  };

  /** A typed number, ready to save. */
  const write = (field: Field, n: number | null, u: Unit): Partial<Numbers> => {
    if (field === "weight") return { weightKg: n === null ? null : fromDisplayWeight(n, u) };
    return { [field]: n === null ? null : Math.round(field === "seconds" && minutes ? n * 60 : n) };
  };

  const unitOf = (field: Field, u: Unit) => (field === "weight" ? u : field === "reps" ? "reps" : minutes ? "min" : "sec");

  /** How the keypad works for a field. */
  const keysFor = (field: Field, u: Unit) => ({
    decimal: field === "weight" || (field === "seconds" && minutes),
    step: field === "weight" ? (u === "kg" ? 2.5 : 5) : field === "reps" ? 1 : 5,
    max: field === "seconds" && minutes ? maxFor(field, u) / 60 : maxFor(field, u),
  });

  /** The faint numbers in a workout's empty boxes. A routine shows only what was typed. */
  const hintFor = (sets: Row[], i: number, last?: WorkoutSet[]) => (workout ? suggestedNumbers(sets as WorkoutSet[], i, last ?? []) : null);

  // The keypad calls back later, so it reads the latest rows from here.
  const latest = useRef(props);
  latest.current = props;

  // Without a choice, a workout shows the next set to do and a routine shows only its rows.
  const nextToDo = workout ? rows.findIndex((r) => !r.done) : -1;
  const lastDone = rows.findLastIndex((r) => r.done);
  const selected = picked !== null && picked < rows.length ? picked : nextToDo;

  const pick = (i: number | null) => {
    setPicked(i);
    setShowOptions(false);
  };

  const open = (i: number, field: Field) => {
    const { rows: now, previous: prev, unit: u } = latest.current;
    const r = now[i];
    if (!r) return closeKeypad();
    setPicked(i);
    const following = fields[fields.indexOf(field) + 1];
    // A routine is planned in one go, so Next walks on to the next set. In a
    // workout the set still has to be lifted, so it stops here.
    const next: [number, Field] | null = following ? [i, following] : !workout && i + 1 < now.length ? [i + 1, fields[0]!] : null;

    openKeypad({
      key: `${tableId}-${i}-${field}`,
      title: exerciseById(exerciseId).name,
      label: `Set ${i + 1} · ${field === "seconds" && !minutes ? field : unitOf(field, u)}`,
      value: read(r, field, u),
      placeholder: read(hintFor(now, i, prev), field, u),
      ...keysFor(field, u),
      nextLabel: next ? "Next" : "Done",
      onChange: (n) => latest.current.onChange(i, write(field, n, u)),
      onNext: next ? () => open(next[0], next[1]) : undefined,
    });
  };

  /** Asks for the goal's numbers, starting from what is there now. */
  const openGoal = (i: number, field: Field) => {
    const { rows: now, previous: prev, unit: u } = latest.current;
    const r = now[i];
    if (!r) return closeKeypad();
    setPicked(i);
    const following = fields[fields.indexOf(field) + 1];
    openKeypad({
      key: `${tableId}-${i}-goal-${field}`,
      title: exerciseById(exerciseId).name,
      label: `Set ${i + 1} goal · ${field === "seconds" && !minutes ? field : unitOf(field, u)}`,
      value: read(r.goal, field, u),
      placeholder: read(r, field, u) ?? read(hintFor(now, i, prev), field, u),
      ...keysFor(field, u),
      nextLabel: following ? "Next" : "Done",
      onChange: (n) => {
        const before = latest.current.rows[i]?.goal ?? { weightKg: null, reps: null, seconds: null };
        latest.current.onGoal?.(i, { ...before, ...write(field, n, u) });
      },
      onNext: following ? () => openGoal(i, following) : undefined,
    });
  };

  const tick = (i: number) => {
    const row = rows[i];
    if (!row || !onToggle) return;
    const hint = hintFor(rows, i, previous);
    // Ask for an empty number instead of saving a set without it. Pull-ups and
    // dips are often done with no added weight.
    const missing = row.done
      ? undefined
      : fields.find(
          (f) =>
            read(row, f, unit) === null &&
            read(hint, f, unit) === null &&
            !(f === "weight" && exerciseById(exerciseId).bodyweight),
        );
    if (missing) {
      buzz("warning");
      return open(i, missing);
    }
    if (onToggle(i)) {
      closeKeypad();
      pick(null);
    }
  };

  /** Last time's set: "60 × 8". */
  const summary = (r: Numbers) => {
    const text = (f: Field) => {
      const n = read(r, f, unit);
      return n === null ? "–" : formatNumber(n);
    };
    return kind === "weight_reps" ? `${text("weight")} × ${text("reps")}` : kind === "reps" ? text("reps") : formatSeconds(r.seconds ?? 0);
  };

  return (
    <View style={{ gap: space.sm }}>
      {rows.map((r, i) => {
        const current = i === selected;
        const last = previous?.[i];
        const goal = hasGoal(r.goal) ? r.goal : null;
        const hint = hintFor(rows, i, previous);
        const result = goalResult(r as WorkoutSet);
        const optionsOpen = current && showOptions;
        const loaded = workout && current && !r.done ? platesFor(exerciseId, read(r, "weight", unit) ?? read(hint, "weight", unit), unit) : null;
        return (
          <View key={i} style={[s.set, r.done && s.setDone]}>
            <View ref={workout && i === lastDone ? guideRef("doneSet") : workout && i === nextToDo ? guideRef("set") : undefined} style={s.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Set ${i + 1}${r.done ? ", done" : ""}. Options`}
                accessibilityState={{ expanded: optionsOpen }}
                onPress={() => {
                  closeKeypad();
                  setPicked(i);
                  setShowOptions(!optionsOpen);
                }}
                style={s.index}
              >
                <Text style={[s.indexText, { color: r.type === "normal" ? (current ? colors.text : colors.textMuted) : typeColor(r.type) }]}>
                  {r.type === "normal" ? i + 1 : TYPE_LABEL[r.type][0]}
                </Text>
              </Pressable>
              {fields.map((field) => (
                <NumberBox
                  key={field}
                  id={`${tableId}-${i}-${field}`}
                  unit={unitOf(field, unit)}
                  label={`Set ${i + 1} ${field === "seconds" && minutes ? "minutes" : field}`}
                  value={read(r, field, unit)}
                  hint={read(hint, field, unit)}
                  current={current && workout && !r.done}
                  plan={!workout}
                  onPress={() => open(i, field)}
                />
              ))}
              {workout ? (
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityLabel={`Set ${i + 1} done`}
                  accessibilityState={{ checked: !!r.done }}
                  onPress={() => tick(i)}
                  style={({ pressed }) => [s.tick, current && !r.done && s.tickCurrent, r.done && s.tickDone, pressed && { opacity: 0.7 }]}
                >
                  <Icon name="checkmark" size={22} color={r.done ? colors.onSuccess : current ? colors.onAccent : colors.textFaint} />
                </Pressable>
              ) : null}
            </View>

            {workout && r.done && result && !result.met ? (
              <Text style={[s.caption, { color: colors.warmup }]}>
                {resultText(result, unit)} · goal {goalText(r.goal!, exerciseId, unit)}
              </Text>
            ) : null}
            {workout && r.done && result?.met && current ? <Text style={[s.caption, { color: colors.success }]}>Goal reached</Text> : null}

            {loaded ? (
              <View style={s.plates}>
                <SetPlates loaded={loaded} unit={unit} />
              </View>
            ) : null}

            {workout && current && !r.done ? (
              <View style={s.hints}>
                {props.onGoal ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={goal ? "Change goal" : "Set a goal"} hitSlop={12} onPress={() => openGoal(i, fields[0]!)}>
                    <Text style={s.hint}>
                      {goal ? "Goal " : ""}
                      <Text style={s.hintStrong}>{goal ? goalText(goal, exerciseId, unit) : "Set a goal"}</Text>
                    </Text>
                  </Pressable>
                ) : null}
                {last ? (
                  <Pressable
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel="Use last time's numbers"
                    onPress={() => props.onChange(i, { weightKg: last.weightKg, reps: last.reps, seconds: last.seconds })}
                  >
                    <Text style={s.hint}>Last time {summary(last)}</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}

            {optionsOpen ? (
              <View style={s.options}>
                {(Object.keys(TYPE_LABEL) as SetType[]).map((t) => (
                  <Pressable
                    key={t}
                    accessibilityRole="button"
                    accessibilityState={{ selected: r.type === t }}
                    onPress={() => {
                      props.onChange(i, { type: t });
                      setShowOptions(false);
                    }}
                    style={[s.option, r.type === t && { borderColor: colors.accent }]}
                  >
                    <Text style={[s.optionText, { color: typeColor(t) }]}>{TYPE_LABEL[t]}</Text>
                  </Pressable>
                ))}
                {props.onGoal && goal && !r.done ? (
                  <Pressable accessibilityRole="button" onPress={() => props.onGoal?.(i, null)} style={s.option}>
                    <Text style={s.optionText}>Remove goal</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remove set ${i + 1}`}
                  onPress={() => {
                    closeKeypad();
                    onRemove(i);
                    pick(null);
                  }}
                  style={s.option}
                >
                  <Text style={[s.optionText, { color: colors.danger }]}>Remove set</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        );
      })}
      <View style={s.foot}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            closeKeypad();
            onAdd();
            pick(null);
          }}
          style={({ pressed }) => [s.add, pressed && { opacity: 0.6 }]}
        >
          <Icon name="add" size={20} color={colors.accent} />
          <Text style={s.addText}>Add set</Text>
        </Pressable>
        {props.footer}
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  set: { borderRadius: radius.md, paddingVertical: 4 },
  setDone: { backgroundColor: colors.successSoft },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  index: { width: 36, height: 48, alignItems: "center", justifyContent: "center" },
  indexText: { fontSize: 16, fontWeight: "700", fontVariant: ["tabular-nums"] },
  box: {
    flex: 1,
    height: 52,
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 5,
    paddingTop: 10,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  boxCurrent: { height: 68, paddingTop: 9, backgroundColor: colors.card },
  /** In the routine editor, every number is there to be changed. */
  boxPlan: { backgroundColor: colors.cardRaised },
  boxEditing: { borderColor: colors.accent },
  number: { ...plate, fontSize: 30, lineHeight: 32, color: colors.text, fontVariant: ["tabular-nums"] },
  numberCurrent: { fontSize: 48, lineHeight: 50 },
  unit: { fontSize: 13, color: colors.textMuted },
  tick: { width: 48, height: 48, marginRight: 4, borderRadius: radius.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.card },
  tickCurrent: { backgroundColor: colors.accent },
  tickDone: { backgroundColor: colors.success },
  caption: { marginLeft: 44, marginBottom: 6, fontSize: 13, fontWeight: "600" },
  plates: { marginLeft: 44, marginTop: 6, marginBottom: -4 },
  hints: { flexDirection: "row", flexWrap: "wrap", columnGap: space.lg, rowGap: 4, marginLeft: 44, paddingVertical: space.sm },
  hint: { fontSize: 13, color: colors.textMuted },
  hintStrong: { fontSize: 13, fontWeight: "700", color: colors.accent },
  options: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginLeft: 44, paddingVertical: space.sm },
  option: { minHeight: 40, justifyContent: "center", paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1.5, borderColor: "transparent", backgroundColor: colors.card },
  optionText: { fontSize: 13, fontWeight: "600", color: colors.text },
  foot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44 },
  add: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, paddingHorizontal: space.sm },
  addText: { color: colors.accent, fontSize: 15, fontWeight: "700" },
}));
