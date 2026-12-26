/**
 * One exercise's sets, shown as tiles with the chosen set in large numbers
 * underneath. The workout screen can tick sets; the routine editor plans them.
 *
 * Tapping a number opens Inko's keypad (components/Keypad.tsx).
 */
import type { ExerciseKind } from "@inko/shared";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Pressable, View, type HostInstance } from "react-native";
import { exerciseById, exerciseKind } from "../lib/exercises";
import { formatNumber, fromDisplayWeight, toDisplayWeight } from "../lib/format";
import { maxFor } from "../lib/limits";
import { buzz } from "../lib/platform";
import type { PlannedSet, SetType, Unit, WorkoutSet } from "../lib/types";
import { colors, font, radius, space, themedStyles } from "../theme";
import { closeKeypad, openKeypad, useKeypadEditing } from "./Keypad";
import { Text } from "./Text";
import { Button, Icon, IconButton } from "./ui";

type Row = PlannedSet & { done?: boolean };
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

/** A set's number in one field, in the person's unit. */
function read(row: PlannedSet | undefined, field: Field, unit: Unit): number | null {
  if (!row) return null;
  if (field === "weight") return row.weightKg === null ? null : toDisplayWeight(row.weightKg, unit);
  return field === "reps" ? row.reps : row.seconds;
}

function BigNumber({ id, label, value, hint, onPress }: { id: string; label: string; value: number | null; hint: number | null; onPress: () => void }) {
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
      style={[s.big, editing && s.bigEditing]}
    >
      <Text style={[s.bigText, value === null && { color: colors.textFaint }]} numberOfLines={1} adjustsFontSizeToFit>
        {shown === null ? "–" : formatNumber(shown)}
      </Text>
      <Text style={s.bigLabel}>{label}</Text>
    </Pressable>
  );
}

export function SetTiles(props: {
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
  onRemove: (index: number) => void;
  onAdd: () => void;
}) {
  const { tableId, exerciseId, rows, unit, previous, onToggle, onRemove, onAdd } = props;
  const [picked, setPicked] = useState<number | null>(null);
  const [showTypes, setShowTypes] = useState(false);
  const kind = exerciseKind(exerciseId);
  const fields = FIELDS[kind];
  const workout = onToggle !== undefined;
  // The keypad calls back later, so it reads the latest rows from here.
  const latest = useRef(props);
  latest.current = props;

  // Without a choice, a workout shows the next set to do and a routine shows only its tiles.
  const nextToDo = workout ? rows.findIndex((r) => !r.done) : -1;
  const selected = picked !== null && picked < rows.length ? picked : nextToDo;
  const row = rows[selected];
  const last = previous?.[selected];

  const pick = (i: number | null) => {
    setPicked(i);
    setShowTypes(false);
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
      label: `Set ${i + 1} · ${field === "weight" ? u : field}`,
      value: read(r, field, u),
      placeholder: read(prev?.[i], field, u),
      decimal: field === "weight",
      step: field === "weight" ? (u === "kg" ? 2.5 : 5) : field === "reps" ? 1 : 5,
      max: maxFor(field, u),
      nextLabel: next ? "Next" : "Done",
      onChange: (n) =>
        latest.current.onChange(
          i,
          field === "weight"
            ? { weightKg: n === null ? null : fromDisplayWeight(n, u) }
            : { [field]: n === null ? null : Math.round(n) },
        ),
      onNext: next ? () => open(next[0], next[1]) : undefined,
    });
  };

  const tick = () => {
    if (!row || !onToggle) return;
    // Ask for an empty number instead of saving a set without it. Pull-ups and
    // dips are often done with no added weight.
    const missing = row.done
      ? undefined
      : fields.find(
          (f) =>
            read(row, f, unit) === null &&
            read(last, f, unit) === null &&
            !(f === "weight" && exerciseById(exerciseId).bodyweight),
        );
    if (missing) {
      buzz("warning");
      return open(selected, missing);
    }
    if (onToggle(selected)) {
      closeKeypad();
      pick(row.done ? selected : null);
    }
  };

  /** "60 × 8", with last time's numbers standing in for empty ones. */
  const summary = (r: PlannedSet, before?: WorkoutSet) => {
    const text = (f: Field) => {
      const n = read(r, f, unit) ?? read(before, f, unit);
      return n === null ? "–" : formatNumber(n);
    };
    return kind === "weight_reps" ? `${text("weight")} × ${text("reps")}` : kind === "reps" ? text("reps") : `${text("seconds")}s`;
  };

  return (
    <View style={{ gap: space.md }}>
      <View style={s.tiles}>
        {rows.map((r, i) => (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityState={{ selected: i === selected }}
            accessibilityLabel={`Set ${i + 1}${r.done ? ", done" : ""}`}
            onPress={() => {
              closeKeypad();
              // In a routine, tapping the chosen set again closes it.
              pick(!workout && i === selected ? null : i);
            }}
            style={[s.tile, r.done && s.tileDone, i === selected && s.tileOn]}
          >
            <View style={s.tileTop}>
              <Text style={[s.tileNumber, r.done && { color: colors.onAccent }, r.type !== "normal" && !r.done && { color: typeColor(r.type) }]}>
                {r.type === "normal" ? `Set ${i + 1}` : TYPE_LABEL[r.type]}
              </Text>
              {r.done ? <Icon name="checkmark" size={13} color={colors.onAccent} /> : null}
            </View>
            <Text style={[s.tileText, r.done && { color: colors.onAccent }]} numberOfLines={1} adjustsFontSizeToFit>
              {summary(r, previous?.[i])}
            </Text>
          </Pressable>
        ))}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add set"
          onPress={() => {
            closeKeypad();
            onAdd();
            pick(workout ? null : rows.length);
          }}
          style={[s.tile, s.tileAdd]}
        >
          <Icon name="add" size={22} color={colors.accent} />
        </Pressable>
      </View>

      {row ? (
        <View style={s.editor}>
          <View style={s.editorTop}>
            <Text style={s.editorTitle}>Set {selected + 1}</Text>
            {last ? (
              <Pressable
                style={{ flex: 1 }}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityLabel="Use last time's numbers"
                onPress={() => props.onChange(selected, { weightKg: last.weightKg, reps: last.reps, seconds: last.seconds })}
              >
                <Text style={font.small} numberOfLines={1}>
                  Last time {summary(last)}
                </Text>
              </Pressable>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            <Pressable hitSlop={6} accessibilityRole="button" accessibilityLabel="Change set type" onPress={() => setShowTypes(!showTypes)} style={s.type}>
              <Text style={[s.typeText, { color: typeColor(row.type) }]}>{TYPE_LABEL[row.type]}</Text>
              <Icon name={showTypes ? "chevron-up" : "chevron-down"} size={13} color={colors.textMuted} />
            </Pressable>
            <IconButton
              name="close"
              label={`Remove set ${selected + 1}`}
              onPress={() => {
                closeKeypad();
                onRemove(selected);
                pick(null);
              }}
            />
          </View>

          {showTypes ? (
            <View style={s.types}>
              {(Object.keys(TYPE_LABEL) as SetType[]).map((t) => (
                <Pressable
                  key={t}
                  accessibilityRole="button"
                  onPress={() => {
                    props.onChange(selected, { type: t });
                    setShowTypes(false);
                  }}
                  style={[s.typeChip, row.type === t && { borderColor: typeColor(t) }]}
                >
                  <Text style={[s.typeText, { color: typeColor(t) }]}>{TYPE_LABEL[t]}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}

          <View style={s.numbers}>
            {fields.map((field) => (
              <BigNumber
                key={field}
                id={`${tableId}-${selected}-${field}`}
                label={field === "weight" ? unit : field}
                value={read(row, field, unit)}
                hint={read(last, field, unit)}
                onPress={() => open(selected, field)}
              />
            ))}
          </View>

          {workout ? (
            <Button
              label={row.done ? `Undo set ${selected + 1}` : `Set ${selected + 1} done`}
              icon={row.done ? "arrow-undo" : "checkmark"}
              variant={row.done ? "secondary" : "success"}
              onPress={tick}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => ({
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tile: {
    width: 84,
    minHeight: 54,
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 10,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: colors.cardRaised,
  },
  tileDone: { backgroundColor: colors.success },
  tileOn: { borderColor: colors.accent },
  tileAdd: { width: 54, alignItems: "center", backgroundColor: "transparent", borderColor: colors.border, borderStyle: "dashed" },
  tileTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  tileNumber: { fontSize: 11, fontWeight: "600", color: colors.textMuted },
  tileText: { fontSize: 15, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  editor: { gap: space.md },
  editorTop: { flexDirection: "row", alignItems: "center", gap: space.sm },
  editorTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  type: { flexDirection: "row", alignItems: "center", gap: 4 },
  typeText: { fontSize: 13, fontWeight: "600" },
  types: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  typeChip: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border },
  numbers: { flexDirection: "row", gap: space.sm },
  big: {
    flex: 1,
    alignItems: "center",
    paddingVertical: space.md,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: colors.cardRaised,
  },
  bigEditing: { borderColor: colors.accent, backgroundColor: colors.accentSoft },
  bigText: { fontSize: 40, lineHeight: 48, fontWeight: "800", color: colors.text, fontVariant: ["tabular-nums"] },
  bigLabel: { fontSize: 13, fontWeight: "600", color: colors.textMuted },
}));
