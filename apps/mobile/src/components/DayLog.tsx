import { exerciseName, setsByExercise } from "@inko/shared";
import { Pressable, View } from "react-native";
import { useLanguage } from "../language";
import { useStore } from "../store";
import { themed } from "../theme";
import type { SetSheetTarget } from "./SetSheet";
import { Card, Heading, Txt } from "./ui";

/** Every set of one day. Tap a set to change it. */
export function DayLog({ day, open }: { day: string; open: (target: SetSheetTarget) => void }) {
  const styles = useStyles();
  const { t, describe } = useLanguage();
  const { state } = useStore();
  return setsByExercise(state, day).map(({ exercise_id, sets }) => (
    <Card key={exercise_id}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}><Heading>{exerciseName(exercise_id)}</Heading></View>
        <Pressable
          role="button"
          aria-label={t("add_exercise_set", { exercise: exerciseName(exercise_id) })}
          style={styles.add}
          onPress={() => open({ type: "add", day, exerciseId: exercise_id })}
        >
          <Txt bold>{t("plus_set")}</Txt>
        </Pressable>
      </View>
      {sets.map((set, i) => (
        <Pressable
          key={set.id}
          role="button"
          aria-label={t("edit_set", { n: i + 1, set: describe(set) })}
          onPress={() => open({ type: "edit", set })}
          style={({ pressed }) => [styles.set, pressed && { opacity: 0.6 }]}
        >
          <Txt muted>{t("set_number", { n: i + 1 })}</Txt>
          <Txt bold style={styles.value}>{describe(set)}</Txt>
          <Txt muted>{t("edit")}</Txt>
        </Pressable>
      ))}
    </Card>
  ));
}

const useStyles = themed((colors) => ({
  top: { flexDirection: "row", alignItems: "center" },
  add: { minHeight: 44, paddingHorizontal: 14, borderRadius: 14, justifyContent: "center", backgroundColor: colors.raised },
  set: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 14, borderTopWidth: 1, borderColor: colors.line },
  value: { flex: 1, fontSize: 19 },
}));
