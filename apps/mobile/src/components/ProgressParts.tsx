/** Parts that Progress and the website's Home both show. */
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import type { MuscleGroup } from "@inko/shared";
import { exerciseById, MUSCLE_GROUPS, MUSCLE_LABEL } from "../lib/exercises";
import { formatDate, formatDuration, formatRelativeDay, formatThousands, formatVolume, toDisplayWeight } from "../lib/format";
import { workoutGoals } from "../lib/goals";
import { formatPR, PR_LABEL, weeklyTotals, workoutDurationSeconds, workoutPRs, workoutSetCount, workoutVolume, type PersonalRecord } from "../lib/stats";
import { useStore } from "../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../theme";
import { BarChart } from "./charts";
import { Text } from "./Text";
import { Icon } from "./ui";

export function VolumeBars({ height }: { height?: number }) {
  const workouts = useStore((st) => st.workouts);
  const unit = useStore((st) => st.profile.unit);
  const weeks = weeklyTotals(workouts, 8);
  return (
    <BarChart
      height={height}
      values={weeks.map((w) => toDisplayWeight(w.volumeKg, unit))}
      labels={weeks.map((w) => `${w.weekStart.getDate()}/${w.weekStart.getMonth() + 1}`)}
      format={(n) => `${formatThousands(n)} ${unit}`}
    />
  );
}

export function MuscleBars({ sets }: { sets: Record<MuscleGroup, number> }) {
  const most = Math.max(1, ...Object.values(sets));
  return MUSCLE_GROUPS.map((m) => (
    <View key={m} style={s.muscle}>
      <Text style={[font.small, { width: 80, color: colors.text }]}>{MUSCLE_LABEL[m]}</Text>
      <View style={s.track}>
        <View style={[s.fill, { width: `${(sets[m] / most) * 100}%`, backgroundColor: muscleColors[m] }]} />
      </View>
      <Text style={[font.small, { width: 32, textAlign: "right" }]}>{sets[m]}</Text>
    </View>
  ));
}

export function PrList({ prs }: { prs: PersonalRecord[] }) {
  const router = useRouter();
  const unit = useStore((st) => st.profile.unit);
  if (prs.length === 0) return <Text style={font.small}>Beat a number from an earlier workout and it shows up here.</Text>;
  return prs.slice(0, 6).map((pr, i) => (
    <View key={i} style={s.pr}>
      <Icon name="trophy-outline" size={18} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={font.body} onPress={() => router.push(`/exercise/${pr.exerciseId}`)}>
          {exerciseById(pr.exerciseId).name}
        </Text>
        <Text style={font.small}>
          {PR_LABEL[pr.kind]} · {formatRelativeDay(pr.at)}
        </Text>
      </View>
      <Text style={[font.body, { color: colors.accent, fontWeight: "700" }]}>{formatPR(pr, unit)}</Text>
    </View>
  ));
}

/** Every past workout, one per line. For screens wide enough for a table. */
export function HistoryTable() {
  const router = useRouter();
  const workouts = useStore((st) => st.workouts);
  const unit = useStore((st) => st.profile.unit);
  return (
    <View role="table">
      <View role="row" style={s.tr}>
        {["Workout", "Date", "Time", "Volume", "Sets", "Goals", "PRs"].map((h, i) => (
          <Text key={h} role="columnheader" style={[font.small, i === 0 ? s.tdName : s.td]}>
            {h}
          </Text>
        ))}
      </View>
      {workouts.map((w) => {
        const goals = workoutGoals(w);
        const prs = workoutPRs(w, workouts).length;
        const cells = [
          formatDate(w.startedAt),
          formatDuration(workoutDurationSeconds(w)),
          formatVolume(workoutVolume(w), unit),
          String(workoutSetCount(w)),
          goals ? `${goals.met}/${goals.planned}` : "–",
          prs ? String(prs) : "–",
        ];
        return (
          <Pressable key={w.id} role="row" onPress={() => router.push(`/history/${w.id}`)} style={({ pressed }) => [s.tr, s.line, pressed && { opacity: 0.6 }]}>
            <Text role="cell" style={[font.body, s.tdName, { fontWeight: "600" }]} numberOfLines={1}>
              {w.name}
            </Text>
            {cells.map((c, i) => (
              <Text key={i} role="cell" style={[font.body, font.number, s.td, i === 5 && prs > 0 && { color: colors.accent, fontWeight: "700" }]} numberOfLines={1}>
                {c}
              </Text>
            ))}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = themedStyles(() => ({
  muscle: { flexDirection: "row", alignItems: "center", gap: space.sm },
  track: { flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: colors.cardRaised, overflow: "hidden" },
  fill: { height: 8, borderRadius: radius.pill },
  pr: { flexDirection: "row", alignItems: "center", gap: space.md },
  tr: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.md },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  td: { flex: 1 },
  tdName: { flex: 1.6 },
}));
