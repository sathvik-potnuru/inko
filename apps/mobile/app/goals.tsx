import { applyActions, exerciseName, goalProgress, LIMITS, removeGoal } from "@inko/shared";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { ExercisePicker } from "../src/components/ExercisePicker";
import { LanguagePicker } from "../src/components/LanguagePicker";
import { Sheet } from "../src/components/Sheet";
import { Stepper, toNumber } from "../src/components/Stepper";
import { Toast } from "../src/components/Toast";
import { Bar, Button, Card, DayPicker, Heading, Page, ThemePicker, Txt } from "../src/components/ui";
import { useLanguage } from "../src/language";
import { useStore } from "../src/store";

export default function Goals() {
  const { t } = useLanguage();
  const { state, today, change, deleteEverything } = useStore();
  const [adding, setAdding] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const progress = goalProgress(state, today);
  const week = progress.find((p) => p.goal.kind === "week_days");
  const daily = progress.filter((p) => p.goal.kind === "day_sets");

  return (
    <Page footer={<Toast />}>
      <Heading large>{t("goals")}</Heading>
      <Card>
        <Heading>{t("days_a_week")}</Heading>
        <DayPicker
          value={week?.goal.target ?? null}
          onChange={(n) => {
            if (n === week?.goal.target) return;
            change((s, c) => applyActions(s, [{ type: "set_goal", kind: "week_days", exercise_id: null, target: n }], c), t("week_goal_set", { n }));
          }}
        />
        {week ? <><Bar done={week.done} target={week.goal.target} /><Txt muted>{t("this_week")}: {t("days_done", { done: week.done, target: week.goal.target })}</Txt></> : null}
      </Card>

      <Heading>{t("for_today")}</Heading>
      {daily.map(({ goal, done }) => (
        <Card key={goal.id}>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Txt bold>{exerciseName(goal.exercise_id ?? "")}</Txt>
              <Txt muted>{t("sets_done", { done, target: goal.target })}</Txt>
            </View>
            <Button label={t("remove")} kind="plain" onPress={() => change((s, c) => removeGoal(s, goal.id, c), t("goal_removed"))} />
          </View>
          <Bar done={done} target={goal.target} />
        </Card>
      ))}
      {daily.length === 0 ? <Txt muted>{t("goal_hint")}</Txt> : null}
      <Button label={t("add_goal")} onPress={() => setAdding(true)} />

      <View style={{ height: 16 }} />
      <Card>
        <Heading>{t("language")}</Heading>
        <LanguagePicker />
      </Card>
      <Card>
        <Heading>{t("appearance")}</Heading>
        <ThemePicker />
        <Txt muted>{t("auto_hint")}</Txt>
      </Card>
      {confirming ? (
        <Card>
          <Txt bold>{t("delete_question")}</Txt>
          <View style={styles.row}>
            <Button label={t("keep")} kind="plain" style={{ flex: 1 }} onPress={() => setConfirming(false)} />
            <Button label={t("delete")} kind="danger" style={{ flex: 1 }} onPress={deleteEverything} />
          </View>
        </Card>
      ) : (
        <Button label={t("delete_data")} kind="danger" onPress={() => setConfirming(true)} />
      )}
      {adding ? <GoalSheet onClose={() => setAdding(false)} /> : null}
    </Page>
  );
}

function GoalSheet({ onClose }: { onClose: () => void }) {
  const { t } = useLanguage();
  const { change } = useStore();
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const [sets, setSets] = useState("4");
  if (!exerciseId) {
    return <Sheet title={t("which_exercise")} onClose={onClose}><ExercisePicker onPick={setExerciseId} /></Sheet>;
  }
  const target = toNumber(sets);
  const valid = target !== null && Number.isInteger(target) && target >= 1 && target <= LIMITS.goalSets;
  return (
    <Sheet title={exerciseName(exerciseId)} onClose={onClose}>
      <Stepper label={t("sets_today")} value={sets} onChange={setSets} step={1} min={1} max={LIMITS.goalSets} />
      <Button
        label={t("set_goal")}
        disabled={!valid}
        onPress={() => {
          if (!valid) return;
          change((s, c) => applyActions(s, [{ type: "set_goal", kind: "day_sets", exercise_id: exerciseId, target }], c), t("day_goal_set", { exercise: exerciseName(exerciseId), n: target }));
          onClose();
        }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
});
