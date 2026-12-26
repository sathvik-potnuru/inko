import { describeSet, exerciseName, goalProgress, repeatLast, streak, trainedDays, undoLast, weekOf } from "@inko/shared";
import { useState } from "react";
import { View } from "react-native";
import { DayLog } from "../src/components/DayLog";
import { SetSheet, type SetSheetTarget } from "../src/components/SetSheet";
import { Toast } from "../src/components/Toast";
import { Bar, Button, Card, Heading, Page, Txt } from "../src/components/ui";
import { useStore } from "../src/store";
import { themed, useColors } from "../src/theme";

const LETTERS = ["M", "T", "W", "T", "F", "S", "S"];

export default function Today() {
  const styles = useStyles();
  const colors = useColors();
  const { state, today, change } = useStore();
  const [sheet, setSheet] = useState<SetSheetTarget | null>(null);
  const days = trainedDays(state);
  const count = streak(state, today);
  const last = state.sets.filter((s) => s.day === today).at(-1);

  return (
    <Page
      footer={
        <View style={{ gap: 10 }}>
          <Toast />
          <View style={styles.actions}>
            <Button
              label="Undo"
              kind="plain"
              disabled={state.history.length === 0}
              onPress={() => change(undoLast, "Undone.", false)}
            />
            <Button
              label="Repeat"
              kind="plain"
              disabled={!last}
              onPress={() => last && change(repeatLast, `${exerciseName(last.exercise_id)}, ${describeSet(last)}. Again!`)}
            />
            <Button label="Add set" style={{ flex: 1 }} onPress={() => setSheet({ type: "add", day: today })} />
          </View>
        </View>
      }
    >
      <View style={styles.top}>
        <View style={{ flex: 1 }}><Heading large>Hi, {state.name}</Heading></View>
        {count > 0 ? <Txt bold style={styles.streak}>{count}-day streak</Txt> : null}
      </View>

      <View style={styles.week}>
        {weekOf(today).map((day, i) => {
          const done = days.has(day);
          return (
            <View key={day} style={{ alignItems: "center", gap: 4 }} aria-label={`${day}, ${done ? "trained" : "not trained"}`}>
              <Txt bold={day === today} muted={day !== today}>{LETTERS[i]}</Txt>
              <View style={[styles.dot, done && styles.done, day === today && styles.today]}>
                {done ? <Txt bold style={{ color: colors.onMark }}>✓</Txt> : null}
              </View>
            </View>
          );
        })}
      </View>

      {goalProgress(state, today).map(({ goal, done }) => (
        <View key={goal.id} style={{ gap: 6 }}>
          <View style={styles.top}>
            <Txt bold style={{ flex: 1 }}>{goal.exercise_id ? exerciseName(goal.exercise_id) : "This week"}</Txt>
            <Txt>{done} of {goal.target} {goal.exercise_id ? "sets" : "days"}</Txt>
          </View>
          <Bar done={done} target={goal.target} />
        </View>
      ))}

      {last ? (
        <DayLog day={today} open={setSheet} />
      ) : (
        <Card>
          <Heading>No sets yet today</Heading>
          <Txt muted>Finish your first set, then tap Add set. That starts today's workout.</Txt>
        </Card>
      )}
      {sheet ? <SetSheet target={sheet} onClose={() => setSheet(null)} /> : null}
    </Page>
  );
}

const useStyles = themed((colors) => ({
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  streak: { color: colors.onAccent, backgroundColor: colors.accent, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14, overflow: "hidden" },
  week: { flexDirection: "row", justifyContent: "space-between" },
  dot: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  done: { backgroundColor: colors.mark, borderColor: colors.mark },
  today: { borderColor: colors.text, borderWidth: 2.5 },
  actions: { flexDirection: "row", gap: 10 },
}));
