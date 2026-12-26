/**
 * The table of sets for one exercise. The workout screen uses it with a
 * "Previous" column and ticks; the routine editor uses it to plan sets.
 *
 * Numbers are tap targets, like in most gym apps: tapping one opens Inko's
 * keypad (components/Keypad.tsx), and Next walks through weight, reps, then
 * the next set.
 */
import type { ExerciseKind } from "@inko/shared";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Pressable, View, type HostInstance } from "react-native";
import { Text } from "./Text";
import { exerciseById, exerciseKind } from "../lib/exercises";
import { formatNumber, fromDisplayWeight, toDisplayWeight } from "../lib/format";
import type { PlannedSet, SetType, Unit, WorkoutSet } from "../lib/types";
import { colors, radius, themedStyles } from "../theme";
import { closeKeypad, openKeypad, useKeypadEditing } from "./Keypad";
import { Icon } from "./ui";

type Row = PlannedSet & { done?: boolean };
type Field = "weight" | "reps" | "seconds";

const FIELDS: Record<ExerciseKind, Field[]> = {
  weight_reps: ["weight", "reps"],
  reps: ["reps"],
  duration: ["seconds"],
};

const TYPE_LABEL: Record<SetType, string> = { normal: "Normal", warmup: "Warm-up", failure: "Failure", drop: "Drop set" };
const TYPE_LETTER: Partial<Record<SetType, string>> = { warmup: "W", failure: "F", drop: "D" };
const typeColor = (type: SetType) => ({ normal: colors.text, warmup: colors.warmup, failure: colors.danger, drop: colors.drop })[type];

/**
 * Screens with a keypad provide this so the box being edited is scrolled
 * above the keypad.
 */
export const ScrollIntoViewContext = createContext<((node: HostInstance) => void) | null>(null);

function Cell({ id, text, placeholder, done, onPress }: { id: string; text: string; placeholder: string; done?: boolean; onPress: () => void }) {
  const editing = useKeypadEditing(id);
  const ref = useRef<HostInstance>(null);
  const scrollIntoView = useContext(ScrollIntoViewContext);
  useEffect(() => {
    if (editing && ref.current && scrollIntoView) scrollIntoView(ref.current);
  }, [editing, scrollIntoView]);
  return (
    <Pressable ref={ref} onPress={onPress} accessibilityRole="button" style={[s.box, done && s.boxDone, editing && s.boxEditing]}>
      <Text style={[s.boxText, !text && { color: colors.textFaint }]}>{text || placeholder}</Text>
    </Pressable>
  );
}

export function SetTable(props: {
  /** A stable id for this table, such as the workout exercise's id. */
  tableId: string;
  exerciseId: string;
  rows: Row[];
  unit: Unit;
  /** Only on the workout screen. */
  previous?: WorkoutSet[];
  onChange: (index: number, patch: Partial<PlannedSet>) => void;
  onToggle?: (index: number) => void;
  onRemove: (index: number) => void;
}) {
  const { tableId, exerciseId, rows, unit, previous, onToggle, onRemove } = props;
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const kind = exerciseKind(exerciseId);
  const fields = FIELDS[kind];
  const workout = onToggle !== undefined;
  // The keypad calls back later, so it reads the latest rows from here.
  const latest = useRef(props);
  latest.current = props;

  let normalCount = 0;
  const labels = rows.map((r) => (r.type === "warmup" ? "W" : String(++normalCount)));
  const shown = (r: Row, i: number) => (TYPE_LETTER[r.type] && r.type !== "warmup" ? TYPE_LETTER[r.type]! : labels[i]!);

  const open = (i: number, field: Field) => {
    const { rows: now, previous: prev, unit: u } = latest.current;
    const r = now[i];
    if (!r) return closeKeypad();
    const p = prev?.[i];
    const fi = fields.indexOf(field);
    const nextPos: [number, Field] | null =
      fi + 1 < fields.length ? [i, fields[fi + 1]!] : i + 1 < now.length ? [i + 1, fields[0]!] : null;
    let normal = 0;
    const label = now.map((x) => (x.type === "warmup" ? "W" : String(++normal)))[i];

    openKeypad({
      key: `${tableId}-${i}-${field}`,
      title: exerciseById(exerciseId).name,
      label: `Set ${label} · ${field === "weight" ? u : field === "reps" ? "reps" : "seconds"}`,
      value: field === "weight" ? (r.weightKg === null ? null : toDisplayWeight(r.weightKg, u)) : field === "reps" ? r.reps : r.seconds,
      placeholder:
        field === "weight" ? (p?.weightKg != null ? toDisplayWeight(p.weightKg, u) : null) : field === "reps" ? (p?.reps ?? null) : (p?.seconds ?? null),
      decimal: field === "weight",
      step: field === "weight" ? (u === "kg" ? 2.5 : 5) : field === "reps" ? 1 : 5,
      nextLabel: nextPos ? "Next" : "Done",
      onChange: (n) =>
        latest.current.onChange(
          i,
          field === "weight"
            ? { weightKg: n === null ? null : fromDisplayWeight(n, u) }
            : field === "reps"
              ? { reps: n === null ? null : Math.round(n) }
              : { seconds: n === null ? null : Math.round(n) },
        ),
      onNext: nextPos ? () => open(nextPos[0], nextPos[1]) : undefined,
    });
  };

  const prevText = (p: WorkoutSet | undefined) => {
    if (!p) return "–";
    if (kind === "duration") return `${p.seconds ?? 0}s`;
    if (kind === "reps") return `${p.reps ?? 0} reps`;
    return `${formatNumber(toDisplayWeight(p.weightKg ?? 0, unit))} × ${p.reps ?? 0}`;
  };

  return (
    <View>
      <View style={s.row}>
        <Text style={[s.head, s.colSet]}>Set</Text>
        {previous ? <Text style={[s.head, s.colPrev]}>Previous</Text> : null}
        {kind === "weight_reps" ? <Text style={[s.head, s.colNum]}>{unit}</Text> : null}
        <Text style={[s.head, s.colNum]}>{kind === "duration" ? "Sec" : "Reps"}</Text>
        <View style={s.colEnd} />
      </View>

      {rows.map((r, i) => {
        const p = previous?.[i];
        return (
          <View key={i}>
            <View style={[s.row, s.setRow, r.done && s.rowDone]}>
              <Pressable
                onPress={() => {
                  closeKeypad();
                  setMenuFor(menuFor === i ? null : i);
                }}
                accessibilityLabel={`Set ${labels[i]} options`}
                style={[s.colSet, s.setBadge]}
              >
                <Text style={[s.setText, { color: typeColor(r.type) }]}>{shown(r, i)}</Text>
              </Pressable>

              {previous ? (
                <Pressable
                  style={s.colPrev}
                  disabled={!p}
                  accessibilityLabel="Use last time's numbers"
                  onPress={() => p && props.onChange(i, { weightKg: p.weightKg, reps: p.reps, seconds: p.seconds })}
                >
                  <Text style={s.prev} numberOfLines={1}>
                    {prevText(p)}
                  </Text>
                </Pressable>
              ) : null}

              {fields.map((field) => {
                const value = field === "weight" ? (r.weightKg === null ? null : toDisplayWeight(r.weightKg, unit)) : field === "reps" ? r.reps : r.seconds;
                const hint =
                  field === "weight"
                    ? p?.weightKg != null
                      ? formatNumber(toDisplayWeight(p.weightKg, unit))
                      : "0"
                    : field === "reps"
                      ? p?.reps != null
                        ? String(p.reps)
                        : "0"
                      : p?.seconds != null
                        ? String(p.seconds)
                        : "0";
                return (
                  <View key={field} style={s.colNum}>
                    <Cell
                      id={`${tableId}-${i}-${field}`}
                      text={value === null ? "" : formatNumber(value)}
                      placeholder={hint}
                      done={r.done}
                      onPress={() => {
                        setMenuFor(null);
                        open(i, field);
                      }}
                    />
                  </View>
                );
              })}

              <View style={s.colEnd}>
                {workout ? (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: !!r.done }}
                    accessibilityLabel={`Complete set ${labels[i]}`}
                    onPress={() => onToggle(i)}
                    style={[s.check, r.done && s.checkOn]}
                  >
                    <Icon name="checkmark" size={18} color={r.done ? colors.onAccent : colors.textMuted} />
                  </Pressable>
                ) : (
                  <Pressable
                    accessibilityLabel={`Remove set ${labels[i]}`}
                    onPress={() => {
                      closeKeypad();
                      onRemove(i);
                    }}
                    hitSlop={6}
                  >
                    <Icon name="close" size={18} color={colors.textMuted} />
                  </Pressable>
                )}
              </View>
            </View>

            {menuFor === i ? (
              <View style={s.menu}>
                {(Object.keys(TYPE_LABEL) as SetType[]).map((t) => (
                  <Pressable
                    key={t}
                    onPress={() => {
                      props.onChange(i, { type: t });
                      setMenuFor(null);
                    }}
                    style={[s.menuChip, r.type === t && { borderColor: typeColor(t) }]}
                  >
                    <Text style={[s.menuText, { color: typeColor(t) }]}>{TYPE_LABEL[t]}</Text>
                  </Pressable>
                ))}
                <Pressable
                  onPress={() => {
                    onRemove(i);
                    setMenuFor(null);
                  }}
                  style={[s.menuChip, { borderColor: colors.dangerSoft }]}
                >
                  <Text style={[s.menuText, { color: colors.danger }]}>Delete set</Text>
                </Pressable>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const s = themedStyles(() => ({
  row: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4 },
  setRow: { paddingVertical: 5, borderRadius: radius.sm },
  rowDone: { backgroundColor: colors.successSoft },
  head: { fontSize: 12, color: colors.textMuted, fontWeight: "600", textAlign: "center", paddingVertical: 4 },
  colSet: { width: 34, alignItems: "center" },
  colPrev: { flex: 1.4, alignItems: "center" },
  colNum: { flex: 1, alignItems: "stretch" },
  colEnd: { width: 36, alignItems: "center" },
  setBadge: { paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.cardRaised },
  setText: { fontWeight: "700", fontSize: 14 },
  prev: { color: colors.textFaint, fontSize: 13, fontVariant: ["tabular-nums"] },
  box: {
    backgroundColor: colors.cardRaised,
    borderRadius: radius.sm,
    paddingVertical: 7,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  boxDone: { backgroundColor: "transparent" },
  boxEditing: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  boxText: { color: colors.text, fontSize: 16, fontWeight: "600", fontVariant: ["tabular-nums"] },
  check: { width: 32, height: 32, borderRadius: radius.sm, backgroundColor: colors.cardRaised, alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: colors.success },
  menu: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingVertical: 8, paddingHorizontal: 4 },
  menuChip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  menuText: { fontSize: 13, fontWeight: "600" },
}));
