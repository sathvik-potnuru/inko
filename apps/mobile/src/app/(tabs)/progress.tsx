import { useRouter } from "expo-router";
import { useMemo } from "react";
import { View } from "react-native";
import { Text } from "../../components/Text";
import { BarChart } from "../../components/charts";
import { MonthCalendar } from "../../components/MonthCalendar";
import { Card, Empty, Icon, Screen, SectionTitle, Stat } from "../../components/ui";
import { WorkoutCard } from "../../components/WorkoutCard";
import { exerciseById, MUSCLE_GROUPS, MUSCLE_LABEL } from "../../lib/exercises";
import { formatDuration, formatRelativeDay, formatThousands, toDisplayWeight } from "../../lib/format";
import { allPRs, formatPR, PR_LABEL, setsPerMuscle, trainedDays, weeklyTotals, workoutDurationSeconds } from "../../lib/stats";
import { useStore } from "../../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../../theme";

export default function Progress() {
  const router = useRouter();
  const workouts = useStore((s) => s.workouts);
  const unit = useStore((s) => s.profile.unit);

  const data = useMemo(() => {
    const monthStart = new Date();
    monthStart.setDate(monthStart.getDate() - 30);
    const prs = allPRs(workouts);
    return {
      weeks: weeklyTotals(workouts, 8),
      trained: trainedDays(workouts),
      muscles: setsPerMuscle(workouts, monthStart),
      prs,
      prsThisMonth: prs.filter((p) => new Date(p.at) >= monthStart).length,
      avgDuration: workouts.length ? workouts.reduce((t, w) => t + workoutDurationSeconds(w), 0) / workouts.length : 0,
    };
  }, [workouts]);

  if (workouts.length === 0) {
    return (
      <Screen title="Progress">
        <Empty icon="stats-chart-outline" title="Your progress shows up here" body="Finish a workout to see your calendar, volume, PRs and history." />
      </Screen>
    );
  }

  const muscleMax = Math.max(1, ...Object.values(data.muscles));

  return (
    <Screen title="Progress">
      <View style={s.stats}>
        <Stat label="Workouts" value={String(workouts.length)} />
        <Stat label="PRs, last 30 days" value={String(data.prsThisMonth)} accent />
      </View>
      <View style={[s.stats, { marginTop: space.sm }]}>
        <Stat label="Average time" value={formatDuration(data.avgDuration)} />
        <Stat label="Training days" value={String(data.trained.size)} />
      </View>

      <SectionTitle>Volume per week</SectionTitle>
      <Card>
        <BarChart
          values={data.weeks.map((w) => toDisplayWeight(w.volumeKg, unit))}
          labels={data.weeks.map((w) => `${w.weekStart.getDate()}/${w.weekStart.getMonth() + 1}`)}
          format={(n) => `${formatThousands(n)} ${unit}`}
        />
      </Card>

      <SectionTitle>Calendar</SectionTitle>
      <Card>
        <MonthCalendar trained={data.trained} />
      </Card>

      <SectionTitle>Sets per muscle, last 30 days</SectionTitle>
      <Card style={{ gap: space.sm }}>
        {MUSCLE_GROUPS.map((m) => (
          <View key={m} style={s.muscle}>
            <Text style={[font.small, { width: 80, color: colors.text }]}>{MUSCLE_LABEL[m]}</Text>
            <View style={s.track}>
              <View style={[s.fill, { width: `${(data.muscles[m] / muscleMax) * 100}%`, backgroundColor: muscleColors[m] }]} />
            </View>
            <Text style={[font.small, { width: 32, textAlign: "right" }]}>{data.muscles[m]}</Text>
          </View>
        ))}
      </Card>

      <SectionTitle>Recent PRs</SectionTitle>
      {data.prs.length === 0 ? (
        <Card>
          <Text style={font.small}>Beat a number from an earlier workout and it shows up here.</Text>
        </Card>
      ) : (
        <Card style={{ gap: space.md }}>
          {data.prs.slice(0, 6).map((pr, i) => (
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
          ))}
        </Card>
      )}

      <SectionTitle>History</SectionTitle>
      {workouts.map((w) => (
        <WorkoutCard key={w.id} workout={w} />
      ))}
    </Screen>
  );
}

const s = themedStyles(() => ({
  stats: { flexDirection: "row", gap: space.sm },
  muscle: { flexDirection: "row", alignItems: "center", gap: space.sm },
  track: { flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: colors.cardRaised, overflow: "hidden" },
  fill: { height: 8, borderRadius: radius.pill },
  pr: { flexDirection: "row", alignItems: "center", gap: space.md },
}));
