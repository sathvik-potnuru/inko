import { exerciseName, goalProgress, repeatLast, streak, trainedDays, undoLast, weekOf } from "@inko/shared";
import { useState } from "react";
import { View } from "react-native";
import { DayLog } from "../src/components/DayLog";
import { SetSheet, type SetSheetTarget } from "../src/components/SetSheet";
import { Toast } from "../src/components/Toast";
import { Bar, Button, Card, Heading, Page, Txt } from "../src/components/ui";
import { useLanguage } from "../src/language";
import { useStore } from "../src/store";
import { themed, useColors } from "../src/theme";

export default function Today() {
  const styles = useStyles();
  const colors = useColors();
  const { t, describe, weekdays } = useLanguage();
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
              label={t("undo")}
              kind="plain"
              style={{ flexGrow: 1 }}
              disabled={state.history.length === 0}
              onPress={() => change(undoLast, t("undone"), false)}
            />
            <Button
              label={t("repeat")}
              kind="plain"
              style={{ flexGrow: 1 }}
              disabled={!last}
              onPress={() => last && change(repeatLast, t("repeated", { exercise: exerciseName(last.exercise_id), set: describe(last) }))}
            />
            <Button label={t("add_set")} style={{ flexGrow: 4 }} onPress={() => setSheet({ type: "add", day: today })} />
          </View>
        </View>
      }
    >
      <View style={[styles.top, styles.wrap]}>
        <View style={styles.hello}><Heading large>{t("hi", { name: state.name ?? "" })}</Heading></View>
        {count > 0 ? <View style={styles.streak}><Txt bold style={{ color: colors.onAccent }}>{t("streak", { n: count })}</Txt></View> : null}
      </View>

      <View style={styles.week}>
        {weekOf(today).map((day, i) => {
          const done = days.has(day);
          return (
            <View key={day} style={{ alignItems: "center", gap: 4 }} aria-label={`${day}, ${t(done ? "trained" : "not_trained")}`}>
              <Txt bold={day === today} muted={day !== today}>{weekdays[i]}</Txt>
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
            <Txt bold style={{ flex: 1 }}>{goal.exercise_id ? exerciseName(goal.exercise_id) : t("this_week")}</Txt>
            <Txt>{t(goal.exercise_id ? "sets_done" : "days_done", { done, target: goal.target })}</Txt>
          </View>
          <Bar done={done} target={goal.target} />
        </View>
      ))}

      {last ? (
        <DayLog day={today} open={setSheet} />
      ) : (
        <Card>
          <Heading>{t("no_sets_title")}</Heading>
          <Txt muted>{t("no_sets_text")}</Txt>
        </Card>
      )}
      {sheet ? <SetSheet target={sheet} onClose={() => setSheet(null)} /> : null}
    </Page>
  );
}

const useStyles = themed((colors) => ({
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  streak: { backgroundColor: colors.accent, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 14 },
  week: { flexDirection: "row", justifyContent: "space-between" },
  dot: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: colors.line, alignItems: "center", justifyContent: "center" },
  done: { backgroundColor: colors.mark, borderColor: colors.mark },
  today: { borderColor: colors.text, borderWidth: 2.5 },
  /** Long words in some languages need a second row on small phones. */
  wrap: { flexWrap: "wrap" },
  hello: { flexGrow: 1, flexShrink: 1 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
}));
