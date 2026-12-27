import { useRouter } from "expo-router";
import { View } from "react-native";
import { Text } from "./Text";
import { exerciseById } from "../lib/exercises";
import { formatDuration, formatRelativeDay, formatVolume } from "../lib/format";
import { workoutGoals } from "../lib/goals";
import { doneSets, workoutDurationSeconds, workoutPRs, workoutSetCount, workoutVolume } from "../lib/stats";
import type { Workout } from "../lib/types";
import { useStore } from "../store";
import { colors, font, space, themedStyles } from "../theme";
import { Card, Icon } from "./ui";

/** One past workout in a list: name, day, numbers and the exercises done. */
export function WorkoutCard({ workout }: { workout: Workout }) {
  const router = useRouter();
  const unit = useStore((s) => s.profile.unit);
  const workouts = useStore((s) => s.workouts);
  const goals = workoutGoals(workout);
  const prs = workoutPRs(workout, workouts).length;

  return (
    <Card onPress={() => router.push(`/history/${workout.id}`)} style={{ marginBottom: space.md }}>
      <View style={s.top}>
        <Text style={font.heading} numberOfLines={1}>
          {workout.name}
        </Text>
        <Text style={font.small}>{formatRelativeDay(workout.startedAt)}</Text>
      </View>
      <View style={s.stats}>
        <Meta icon="time-outline" text={formatDuration(workoutDurationSeconds(workout))} />
        <Meta icon="barbell-outline" text={formatVolume(workoutVolume(workout), unit)} />
        <Meta icon="layers-outline" text={`${workoutSetCount(workout)} sets`} />
        {goals ? <Meta icon="flag-outline" text={`${goals.met}/${goals.planned} goals`} /> : null}
        {prs > 0 ? <Meta icon="trophy-outline" text={`${prs} PR${prs > 1 ? "s" : ""}`} accent /> : null}
      </View>
      {workout.exercises.slice(0, 4).map((e) => (
        <Text key={e.id} style={[font.small, { color: colors.text }]} numberOfLines={1}>
          {doneSets(e.sets).length} × {exerciseById(e.exerciseId).name}
        </Text>
      ))}
      {workout.exercises.length > 4 ? <Text style={font.small}>+{workout.exercises.length - 4} more</Text> : null}
    </Card>
  );
}

function Meta({ icon, text, accent }: { icon: "time-outline" | "barbell-outline" | "layers-outline" | "trophy-outline" | "flag-outline"; text: string; accent?: boolean }) {
  return (
    <View style={s.meta}>
      <Icon name={icon} size={14} color={accent ? colors.accent : colors.textMuted} />
      <Text style={[font.small, accent && { color: colors.accent }]}>{text}</Text>
    </View>
  );
}

const s = themedStyles(() => ({
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: space.sm },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: space.md, marginVertical: space.sm },
  meta: { flexDirection: "row", alignItems: "center", gap: 4 },
}));
