/**
 * The large view in hands-free, opened with a button. Large enough to read from the bench: the
 * figure, which set it is, and its numbers. While resting, the time left takes
 * their place. The sets themselves are one tap away.
 */
import { useState } from "react";
import { useWindowDimensions, View } from "react-native";
import { exerciseById } from "../lib/exercises";
import { formatClock } from "../lib/format";
import { nextUp } from "../lib/glance";
import { useNow } from "../lib/platform";
import { useStore } from "../store";
import type { WorkoutExercise } from "../lib/types";
import { colors, font, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Button, Icon } from "./ui";
import { MIN_SCENE, WorkoutScene } from "./WorkoutScene";

/** What everything under the figure needs. */
const TEXT_HEIGHT = 310;
const LARGEST = 88;
/** A bold digit is about this wide for its size. */
const DIGIT = 0.64;

interface Props {
  exercise: WorkoutExercise;
  /** The height it has on screen. */
  room: number;
  /** Sets in the whole workout. */
  sets: { done: number; all: number };
  onShowSets: () => void;
}

export function GlanceView({ exercise, room, sets, onShowSets }: Props) {
  const workouts = useStore((s) => s.workouts);
  const unit = useStore((s) => s.profile.unit);
  const rest = useStore((s) => s.rest);
  const now = useNow(250);
  const { height } = useWindowDimensions();
  const [width, setWidth] = useState(0);

  const left = rest ? Math.ceil((rest.endsAt - now) / 1000) : 0;
  const { number, total, values } = nextUp(exercise, workouts, unit);
  const plain = values.map((v) => `${v.value} ${v.unit}`).join(" × ");
  const longest = Math.max(1, ...values.map((v) => v.value.length));
  const size = Math.min(LARGEST, width / Math.max(1, values.length) / (longest * DIGIT));

  return (
    <View style={s.view} onLayout={(e) => setWidth(e.nativeEvent.layout.width - space.lg * 2)}>
      <WorkoutScene exerciseId={exercise.exerciseId} height={Math.round(Math.max(MIN_SCENE, Math.min(room - TEXT_HEIGHT, height * 0.42)))} ready={room > 0} sets={sets} />
      <View style={s.words}>
        <Text style={s.name} numberOfLines={2} accessibilityRole="header">
          {exerciseById(exercise.exerciseId).name}
        </Text>
        {left > 0 ? (
          <View style={s.middle} accessible accessibilityLabel={`Rest, ${left} seconds left`}>
            <Text style={s.set}>Rest</Text>
            <Text style={[s.big, { color: colors.success, fontSize: LARGEST, lineHeight: LARGEST * 1.15 }]}>{formatClock(left)}</Text>
            <Text style={s.after}>{number ? `Then set ${number} of ${total}${plain ? ` · ${plain}` : ""}` : "All sets done"}</Text>
          </View>
        ) : number ? (
          <View style={s.middle} accessible accessibilityLabel={`Set ${number} of ${total}. ${plain}`}>
            <Text style={s.set}>{`Set ${number} of ${total}`}</Text>
            {values.length ? (
              <View style={s.numbers}>
                {values.map((v) => (
                  <View key={v.unit} style={s.number}>
                    <Text style={[s.big, { fontSize: size, lineHeight: size * 1.15 }]}>{v.value}</Text>
                    <Text style={s.unit}>{v.unit}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={s.after}>Say the weight and reps when you finish</Text>
            )}
          </View>
        ) : (
          <View style={s.middle}>
            <Icon name="checkmark-circle" size={64} color={colors.success} />
            <Text style={s.set}>{total ? `All ${total} sets done` : "No sets yet"}</Text>
          </View>
        )}
      </View>
      <Button label="Show sets" icon="list-outline" variant="ghost" small onPress={onShowSets} />
    </View>
  );
}

const s = themedStyles(() => ({
  view: { flexGrow: 1, alignItems: "stretch", gap: space.md, paddingHorizontal: space.lg, paddingTop: space.sm },
  words: { flexGrow: 1, justifyContent: "center", gap: space.sm },
  name: { color: colors.text, fontSize: 30, lineHeight: 38, fontWeight: "800", letterSpacing: -0.6, textAlign: "center" },
  middle: { alignItems: "center", gap: 2 },
  set: { color: colors.accent, fontSize: 20, lineHeight: 28, fontWeight: "700" },
  after: { ...font.body, fontSize: 18, lineHeight: 26, textAlign: "center" },
  numbers: { flexDirection: "row", alignSelf: "stretch" },
  number: { flex: 1, alignItems: "center" },
  big: { color: colors.text, fontWeight: "800", letterSpacing: -2, fontVariant: ["tabular-nums"] },
  unit: { color: colors.textMuted, fontSize: 18, lineHeight: 24, fontWeight: "600" },
}));
