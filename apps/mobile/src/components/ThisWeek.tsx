/** On Home: this week as a loaded bar, with the days against the goal and the weight lifted. */
import { View } from "react-native";
import { formatVolume } from "../lib/format";
import { useLayout } from "../lib/layout";
import { daysThisWeek, streakHint, weeklyTotals, weekStreak } from "../lib/stats";
import { useStore } from "../store";
import { colors, font, plate, space, themedStyles } from "../theme";
import { WeekBarbell } from "./Barbell";
import { CountUp } from "./CountUp";
import { Text } from "./Text";

export function ThisWeek() {
  const layout = useLayout();
  const wide = layout === "wide";
  const roomy = wide || layout === "medium";
  const workouts = useStore((st) => st.workouts);
  const { weeklyGoal: goal, unit } = useStore((st) => st.profile);
  const done = daysThisWeek(workouts);
  const streak = weekStreak(workouts, goal);
  const left = goal - done;
  const lifted = weeklyTotals(workouts, 1)[0]!.volumeKg;
  const next = streakHint(streak, done, goal) ?? `${left > 0 ? `${left} more to go` : "Goal reached"}, ${streak} ${streak === 1 ? "week" : "weeks"} in a row`;
  return (
    <View style={[s.all, roomy && s.roomy]}>
      <View style={roomy && { width: wide ? 230 : 215 }}>
        <Text style={[s.big, wide && s.huge]}>
          {done} of {goal} days
        </Text>
        <Text style={font.small}>{next}</Text>
      </View>
      <View style={roomy && { flex: 1 }}>
        <WeekBarbell height={wide ? 136 : 116} />
      </View>
      {lifted > 0 ? (
        <View style={roomy ? { width: wide ? 200 : 150, alignItems: "flex-end" } : s.lifted}>
          <CountUp style={roomy ? [s.big, wide && s.huge] : s.liftedText} value={formatVolume(lifted, unit)} />
          <Text style={font.small}>lifted this week</Text>
        </View>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => ({
  all: { gap: space.md },
  roomy: { flexDirection: "row", alignItems: "center", gap: space.xl },
  big: { ...plate, fontSize: 46, lineHeight: 48, color: colors.text },
  huge: { fontSize: 60, lineHeight: 60 },
  lifted: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  liftedText: { ...plate, fontSize: 28, lineHeight: 30, color: colors.text },
}));
