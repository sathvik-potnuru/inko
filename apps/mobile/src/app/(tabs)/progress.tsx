import { useMemo } from "react";
import { View } from "react-native";
import { Text } from "../../components/Text";
import { Cell, Grid, Section } from "../../components/web/Grid";
import { HistoryTable, MuscleBars, PrList, VolumeBars } from "../../components/ProgressParts";
import { DayCards, HowAmIDoing } from "../../components/DayCards";
import { MonthCalendar } from "../../components/MonthCalendar";
import { Empty, Screen, Stat } from "../../components/ui";
import { WorkoutCard } from "../../components/WorkoutCard";
import { formatDuration } from "../../lib/format";
import { useLayout } from "../../lib/layout";
import { allPRs, setsPerMuscle, trainedDays, workoutDurationSeconds, weekStreak } from "../../lib/stats";
import { useStore } from "../../store";
import { font, space, themedStyles } from "../../theme";

export default function Progress() {
  const layout = useLayout();
  const app = layout === "app";
  const workouts = useStore((s) => s.workouts);
  const streak = weekStreak(workouts, useStore((s) => s.profile.weeklyGoal));

  const data = useMemo(() => {
    const monthStart = new Date();
    monthStart.setDate(monthStart.getDate() - 30);
    const prs = allPRs(workouts);
    return {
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
        <Grid>
          <DayCards />
        </Grid>
      </Screen>
    );
  }

  return (
    <Screen title="Progress">
      <Grid>
        <Cell wide={12}>
          <HowAmIDoing />
        </Cell>
        <Cell wide={6}>
          <View style={s.stats}>
            <Stat label="Workouts" value={String(workouts.length)} />
            <Stat label="PRs, last 30 days" value={String(data.prsThisMonth)} accent />
          </View>
        </Cell>
        <Cell wide={6}>
          <View style={[s.stats, app && { marginTop: space.sm }]}>
            <Stat label="Average time" value={formatDuration(data.avgDuration)} />
            <Stat label="Training days" value={String(data.trained.size)} />
          </View>
        </Cell>

        <Cell wide={8}>
          <Section title="Volume per week">
            <VolumeBars height={app ? undefined : 230} />
          </Section>
        </Cell>
        <Cell wide={4} medium={6}>
          <Section title="Calendar" right={<Text style={font.small}>{streak}-week streak</Text>}>
            <MonthCalendar trained={data.trained} />
          </Section>
        </Cell>
        <DayCards />
        <Cell wide={6} medium={6}>
          <Section title="Sets per muscle, last 30 days" style={{ gap: app ? space.sm : space.lg }}>
            <MuscleBars sets={data.muscles} />
          </Section>
        </Cell>
        <Cell wide={6}>
          <Section title="Recent PRs" style={{ gap: space.md }}>
            <PrList prs={data.prs} />
          </Section>
        </Cell>

        <Cell wide={12}>
          <Section title="History" bare>
            {layout === "medium" || layout === "wide" ? <HistoryTable /> : workouts.map((w) => <WorkoutCard key={w.id} workout={w} />)}
          </Section>
        </Cell>
      </Grid>
    </Screen>
  );
}

const s = themedStyles(() => ({
  stats: { flexDirection: "row", gap: space.sm },
}));
