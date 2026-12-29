import { useRouter } from "expo-router";
import { useMemo } from "react";
import { View } from "react-native";
import { RecapLinks } from "../../components/RecapParts";
import { Text } from "../../components/Text";
import { Cell, Grid, Section } from "../../components/web/Grid";
import { HistoryHead, HistoryRow, LiftList, MuscleBars, prCounts, PrList, TrainingCalendar, VolumeBars } from "../../components/ProgressParts";
import { AskCard } from "../../components/AskInko";
import { DayCards, HowAmIDoing } from "../../components/DayCards";
import { Button, Empty, Screen, Stat } from "../../components/ui";
import { WorkoutCard } from "../../components/WorkoutCard";
import { formatDuration } from "../../lib/format";
import { useLayout } from "../../lib/layout";
import { allPRs, daysBefore, mainLifts, setsPerMuscle, TREND_DAYS, workoutDurationSeconds, weekStreak } from "../../lib/stats";
import { useStore } from "../../store";
import { font, space, themedStyles } from "../../theme";

/** Past workouts shown here. The rest are one tap away, so the page stays short after a year of training. */
const RECENT = 3;

export default function Progress() {
  const router = useRouter();
  const layout = useLayout();
  const app = layout === "app";
  const table = layout === "medium" || layout === "wide";
  const workouts = useStore((s) => s.workouts);
  const streak = weekStreak(workouts, useStore((s) => s.profile.weeklyGoal));

  const data = useMemo(() => {
    const monthStart = daysBefore(30);
    const prs = allPRs(workouts);
    return {
      muscles: setsPerMuscle(workouts, monthStart),
      prs,
      prCounts: prCounts(prs),
      prsThisMonth: prs.filter((p) => new Date(p.at) >= monthStart).length,
      workoutsThisMonth: workouts.filter((w) => new Date(w.startedAt) >= monthStart).length,
      lifts: mainLifts(workouts, daysBefore(TREND_DAYS)),
      avgDuration: workouts.length ? workouts.reduce((t, w) => t + workoutDurationSeconds(w), 0) / workouts.length : 0,
    };
  }, [workouts]);

  if (workouts.length === 0) {
    return (
      <Screen title="Progress">
        <Empty
          icon="stats-chart-outline"
          title="Your progress shows up here"
          body="Finish a workout to see your calendar, volume, PRs and history."
          action={<Button label="Go to Train" variant="primary" style={{ marginTop: space.sm }} onPress={() => router.dismissTo("/train")} />}
        />
        <Grid>
          <DayCards />
        </Grid>
      </Screen>
    );
  }

  const recent = workouts.slice(0, RECENT);
  return (
    <Screen title="Progress">
      <Grid>
        <Cell wide={12}>
          <RecapLinks />
        </Cell>
        <Cell wide={6}>
          <HowAmIDoing />
        </Cell>
        <Cell wide={6}>
          <AskCard />
        </Cell>
        <Cell wide={6}>
          <View style={[s.stats, app && { marginTop: space.sm }]}>
            <Stat live label="All workouts" value={String(workouts.length)} onPress={() => router.push("/history")} />
            <Stat live label="PRs, last 30 days" value={String(data.prsThisMonth)} accent onPress={() => router.push("/records")} />
          </View>
        </Cell>
        <Cell wide={6}>
          <View style={[s.stats, app && { marginTop: space.sm }]}>
            <Stat live label="Workouts, last 30 days" value={String(data.workoutsThisMonth)} />
            <Stat live label="Average time" value={formatDuration(data.avgDuration)} />
          </View>
        </Cell>

        <Cell wide={8} medium={6}>
          <Section title="Volume per week">
            <VolumeBars height={app ? undefined : 230} />
          </Section>
        </Cell>
        <Cell wide={4} medium={6}>
          <Section title="Calendar" right={<Text style={font.small}>{streak}-week streak</Text>}>
            <TrainingCalendar />
          </Section>
        </Cell>

        <Cell wide={12}>
          <Section
            title="Past workouts"
            bare
            right={workouts.length > RECENT ? <Button small variant="ghost" label={`See all ${workouts.length}`} onPress={() => router.push("/history")} /> : undefined}
          >
            {table ? (
              <View role="table">
                <HistoryHead />
                {recent.map((w) => (
                  <HistoryRow key={w.id} workout={w} prs={data.prCounts.get(w.id) ?? 0} />
                ))}
              </View>
            ) : (
              recent.map((w) => <WorkoutCard key={w.id} workout={w} />)
            )}
          </Section>
        </Cell>

        <Cell wide={6} medium={6}>
          <Section title="Sets per muscle, last 30 days">
            <MuscleBars sets={data.muscles} />
          </Section>
        </Cell>
        <Cell wide={6} medium={6}>
          <Section title="Your main lifts, last 2 months">
            {data.lifts.length ? <LiftList lifts={data.lifts} /> : <Text style={font.small}>Do an exercise in two workouts to see if it's going up.</Text>}
          </Section>
        </Cell>
        <Cell wide={12}>
          <Section title="Recent PRs" right={data.prs.length ? <Button small variant="ghost" label="See all" onPress={() => router.push("/records")} /> : undefined}>
            <PrList prs={data.prs} />
          </Section>
        </Cell>
        <DayCards />
      </Grid>
    </Screen>
  );
}

const s = themedStyles(() => ({
  stats: { flexDirection: "row", gap: space.sm },
}));
