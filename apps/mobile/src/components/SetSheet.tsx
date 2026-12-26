import { applyActions, describeSet, editSet, exerciseName, lastSetOf, LIMITS, removeSet, type LoggedSet } from "@inko/shared";
import { useState } from "react";
import { useStore } from "../store";
import { useColors } from "../theme";
import { ExercisePicker } from "./ExercisePicker";
import { Sheet } from "./Sheet";
import { Stepper, toNumber, toText } from "./Stepper";
import { Button, Txt } from "./ui";

export type SetSheetTarget =
  | { type: "add"; day: string; exerciseId?: string }
  | { type: "edit"; set: LoggedSet };

const outside = (n: number | null, min: number, max: number, whole: boolean) =>
  n !== null && !(n >= min && n <= max && (!whole || Number.isInteger(n)));

/** Adds sets, or changes one. The last numbers are filled in to save taps. */
export function SetSheet({ target, onClose }: { target: SetSheetTarget; onClose: () => void }) {
  const colors = useColors();
  const { state, change } = useStore();
  const editing = target.type === "edit" ? target.set : null;
  const firstId = editing?.exercise_id ?? (target.type === "add" ? target.exerciseId : undefined) ?? null;
  const first = editing ?? (firstId ? lastSetOf(state, firstId) : null);

  const [exerciseId, setExerciseId] = useState(firstId);
  const [picking, setPicking] = useState(firstId === null);
  const [sets, setSets] = useState("1");
  const [reps, setReps] = useState(toText(first?.reps ?? null));
  const [weight, setWeight] = useState(toText(first?.weight_kg ?? null));

  if (picking || exerciseId === null) {
    return (
      <Sheet title="Which exercise?" onClose={onClose}>
        <ExercisePicker
          onPick={(id) => {
            setExerciseId(id);
            setPicking(false);
            if (editing) return; // keep the numbers, only the exercise was wrong
            const last = lastSetOf(state, id);
            setReps(toText(last?.reps ?? null));
            setWeight(toText(last?.weight_kg ?? null));
          }}
        />
      </Sheet>
    );
  }

  const name = exerciseName(exerciseId);
  const last = lastSetOf(state, exerciseId);
  const n = { sets: toNumber(sets), reps: toNumber(reps), weight: toNumber(weight) };
  const problem =
    n.sets === null || outside(n.sets, 1, LIMITS.sets, true) ? `Sets must be 1 to ${LIMITS.sets}.`
    : outside(n.reps, 1, LIMITS.reps, true) ? `Reps must be 1 to ${LIMITS.reps}.`
    : outside(n.weight, 0, LIMITS.weightKg, false) ? `Weight must be 0 to ${LIMITS.weightKg} kg.`
    : null;

  const save = () => {
    if (problem || n.sets === null) return;
    const count = n.sets;
    // Two decimals, like the database column planned for it.
    const details = { reps: n.reps, weight_kg: n.weight === null ? null : Math.round(n.weight * 100) / 100 };
    if (editing) {
      change((s, c) => editSet(s, editing.id, { exercise_id: exerciseId, ...details }, c), `${name} updated.`);
    } else if (target.type === "add") {
      change(
        (s, c) => applyActions(s, [{ type: "log_sets", exercise_id: exerciseId, mode: "add", groups: [{ sets: count, ...details }] }], c, target.day),
        `${name}, ${count === 1 ? "" : `${count} sets, `}${describeSet(details)}. Saved.`,
      );
    }
    onClose();
  };

  return (
    <Sheet title={name} onClose={onClose}>
      {!editing && last ? <Txt muted>Last time: {describeSet(last)}</Txt> : null}
      <Stepper label="Weight" unit="kg" value={weight} onChange={setWeight} step={2.5} min={0} max={LIMITS.weightKg} decimal />
      <Stepper label="Reps" value={reps} onChange={setReps} step={1} min={1} max={LIMITS.reps} />
      {editing ? null : <Stepper label="Sets" value={sets} onChange={setSets} step={1} min={1} max={LIMITS.sets} />}
      {problem
        ? <Txt style={{ color: colors.danger }}>{problem}</Txt>
        : <Txt muted>Leave weight or reps empty if you don't know them.</Txt>}
      <Button label={editing ? "Save changes" : "Save"} onPress={save} disabled={problem !== null} />
      <Button label="Change exercise" kind="plain" onPress={() => setPicking(true)} />
      {editing ? (
        <Button
          label="Delete set"
          kind="danger"
          onPress={() => {
            change((s, c) => removeSet(s, editing.id, c), `${name} set deleted.`);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}
