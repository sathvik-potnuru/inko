/** Home's last few workouts, each with what was lifted, like the pages of a training log. */
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import { exerciseById } from "../lib/exercises";
import { formatDate, formatVolume } from "../lib/format";
import { bestLifts } from "../lib/previousLifts";
import { workoutVolume } from "../lib/stats";
import { useStore } from "../store";
import { colors, font, space, themedStyles } from "../theme";
import { Text } from "./Text";

const SHOWN = 3;
const LIFTS = 3;

export function PreviousWorkouts() {
  const router = useRouter();
  const workouts = useStore((st) => st.workouts);
  const unit = useStore((st) => st.profile.unit);
  return (
    <View>
      {workouts.slice(0, SHOWN).map((w, i) => (
        <Pressable key={w.id} accessibilityRole="button" accessibilityLabel={`Open ${w.name}, ${formatDate(w.startedAt)}`} onPress={() => router.push(`/history/${w.id}`)} style={({ pressed }) => [s.workout, i > 0 && s.line, pressed && { opacity: 0.6 }]}>
          <View style={s.head}>
            <Text style={[font.heading, { flex: 1 }]} numberOfLines={1}>
              {w.name}
            </Text>
            <Text style={font.small}>{`${formatDate(w.startedAt)} · ${formatVolume(workoutVolume(w), unit)}`}</Text>
          </View>
          {bestLifts(w, unit).slice(0, LIFTS).map((l) => (
            <View key={l.id} style={s.head}>
              <Text style={[font.small, { flex: 1 }]} numberOfLines={1}>
                {exerciseById(l.exerciseId).name}
              </Text>
              <Text style={s.best}>{l.best}</Text>
            </View>
          ))}
        </Pressable>
      ))}
    </View>
  );
}

const s = themedStyles(() => ({
  workout: { paddingVertical: space.md, gap: 5 },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  head: { flexDirection: "row", alignItems: "baseline", gap: space.md },
  best: { color: colors.text, fontSize: 14, lineHeight: 19, fontWeight: "700", fontVariant: ["tabular-nums"] },
}));
