import { applyActions, exerciseName, goalProgress, LIMITS, removeGoal } from "@inko/shared";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { ExercisePicker } from "../src/components/ExercisePicker";
import { Sheet } from "../src/components/Sheet";
import { Stepper, toNumber } from "../src/components/Stepper";
import { Toast } from "../src/components/Toast";
import { Bar, Button, Card, DayPicker, Heading, Page, ThemePicker, Txt } from "../src/components/ui";
import { useStore } from "../src/store";

export default function Goals() {
  const { state, today, change, deleteEverything } = useStore();
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const progress = goalProgress(state, today);
  const week = progress.find((p) => p.goal.kind === "week_days");
  const daily = progress.filter((p) => p.goal.kind === "day_sets");

  return (
    <Page footer={<Toast />}>
      <Heading large>Goals</Heading>
      <Card>
        <Heading>Days a week</Heading>
        <DayPicker
          value={week?.goal.target ?? null}
          onChange={(n) => {
            if (n === week?.goal.target) return;
            change((s, c) => applyActions(s, [{ type: "set_goal", kind: "week_days", exercise_id: null, target: n }], c), `Goal set. ${n} ${n === 1 ? "day" : "days"} a week.`);
          }}
        />
        {week ? <><Bar done={week.done} target={week.goal.target} /><Txt muted>{week.done} of {week.goal.target} days this week</Txt></> : null}
      </Card>

      <Heading>For today</Heading>
      {daily.map(({ goal, done }) => (
        <Card key={goal.id}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Txt bold>{exerciseName(goal.exercise_id ?? "")}</Txt>
              <Txt muted>{done} of {goal.target} sets</Txt>
            </View>
            <Button label="Remove" kind="plain" onPress={() => change((s, c) => removeGoal(s, goal.id, c), "Goal removed.")} />
          </View>
          <Bar done={done} target={goal.target} />
        </Card>
      ))}
      {daily.length === 0 ? <Txt muted>Pick an exercise and how many sets you want to finish today.</Txt> : null}
      <Button label="Add a goal for today" onPress={() => setAdding(true)} />

      <View style={{ height: 16 }} />
      <Card>
        <Heading>Appearance</Heading>
        <ThemePicker />
        <Txt muted>Auto follows your phone's setting.</Txt>
      </Card>
      {confirming ? (
        <Card>
          <Txt bold>Delete every set and goal on this device? This can't be undone.</Txt>
          <View style={styles.row}>
            <Button label="Keep it" kind="plain" style={{ flex: 1 }} onPress={() => setConfirming(false)} />
            <Button label="Delete" kind="danger" style={{ flex: 1 }} onPress={deleteEverything} />
          </View>
        </Card>
      ) : (
        <Button label="Delete my data" kind="danger" onPress={() => setConfirming(true)} />
      )}
      {adding ? <GoalSheet onClose={() => setAdding(false)} /> : null}
    </Page>
  );
}

function GoalSheet({ onClose }: { onClose: () => void }) {
  const { change } = useStore();
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [sets, setSets] = useState("4");
  if (!exerciseId) {
    return <Sheet title="Which exercise?" onClose={onClose}><ExercisePicker onPick={setExerciseId} /></Sheet>;
  }
  const target = toNumber(sets);
  const valid = target !== null && Number.isInteger(target) && target >= 1 && target <= LIMITS.goalSets;
  return (
    <Sheet title={exerciseName(exerciseId)} onClose={onClose}>
      <Stepper label="Sets today" value={sets} onChange={setSets} step={1} min={1} max={LIMITS.goalSets} />
      <Button
        label="Set goal"
        disabled={!valid}
        onPress={() => {
          if (!valid) return;
          change((s, c) => applyActions(s, [{ type: "set_goal", kind: "day_sets", exercise_id: exerciseId, target }], c), `Goal set. ${exerciseName(exerciseId)}, ${target} sets.`);
          onClose();
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
});
