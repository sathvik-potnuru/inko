import { describeSet, exerciseName, setsByExercise } from "@inko/shared";
import { Pressable, View } from "react-native";
import { useStore } from "../store";
import { themed } from "../theme";
import type { SetSheetTarget } from "./SetSheet";
import { Card, Heading, Txt } from "./ui";

/** Every set of one day. Tap a set to change it. */
export function DayLog({ day, open }: { day: string; open: (target: SetSheetTarget) => void }) {
  const styles = useStyles();
  const { state } = useStore();
  return setsByExercise(state, day).map(({ exercise_id, sets }) => (
    <Card key={exercise_id}>
      <View style={styles.top}>
        <View style={{ flex: 1 }}><Heading>{exerciseName(exercise_id)}</Heading></View>
        <Pressable
          role="button"
          aria-label={`Add ${exerciseName(exercise_id)} set`}
          style={styles.add}
          onPress={() => open({ type: "add", day, exerciseId: exercise_id })}
        >
          <Txt bold>+ Set</Txt>
        </Pressable>
      </View>
      {sets.map((set, i) => (
        <Pressable
          key={set.id}
          role="button"
          aria-label={`Edit set ${i + 1}, ${describeSet(set)}`}
          onPress={() => open({ type: "edit", set })}
          style={({ pressed }) => [styles.set, pressed && { opacity: 0.6 }]}
        >
          <Txt muted>Set {i + 1}</Txt>
          <Txt bold style={styles.value}>{describeSet(set)}</Txt>
          <Txt muted>Edit</Txt>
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
