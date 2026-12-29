/** One muscle: how much it was trained, with what, and when. Opened from the bars on Progress. */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BackHeader } from "../../components/BackHeader";
import { LiftList, WeekBars } from "../../components/ProgressParts";
import { Text } from "../../components/Text";
import { Button, Empty, Stat, usePageStyle } from "../../components/ui";
import { Cell, Grid, Section } from "../../components/web/Grid";
import { MUSCLE_GROUPS, MUSCLE_LABEL } from "../../lib/exercises";
import { formatRelativeDay } from "../../lib/format";
import { useLayout } from "../../lib/layout";
import { daysBefore, exercisesDone, setsPerMuscle, workoutsWhere } from "../../lib/stats";
import { useStore } from "../../store";
import { colors, font, space, themedStyles } from "../../theme";

export default function Muscle() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pageStyle = usePageStyle();
  const app = useLayout() === "app";
  const workouts = useStore((s) => s.workouts);
  // An address typed by hand can name anything.
  const muscle = MUSCLE_GROUPS.find((m) => m === id);

  const data = useMemo(() => {
    if (!muscle) return null;
    const month = setsPerMuscle(workouts, daysBefore(30))[muscle];
    return {
      month,
      // Two months without the last one leaves the 30 days before it.
      monthBefore: setsPerMuscle(workouts, daysBefore(60))[muscle] - month,
      trained: workoutsWhere(workouts, { muscle }),
      exercises: exercisesDone(workouts, { muscle }),
    };
  }, [workouts, muscle]);

  if (!muscle || !data) {
    return (
      <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
        <BackHeader title="Muscle" home="/progress" />
        <Empty icon="alert-circle-outline" title="Muscle not found" body="Pick one from the bars on Progress." />
      </View>
    );
  }

  const name = MUSCLE_LABEL[muscle];
  const find = <Button label={`Find ${name.toLowerCase()} exercises`} icon="search" variant="outline" onPress={() => router.push({ pathname: "/exercises", params: { muscle } })} />;
  // Workouts are kept newest first, but a synced one can arrive late.
  const last = data.trained.reduce((latest, w) => (w.startedAt > latest ? w.startedAt : latest), "");

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <BackHeader title={name} hint={last ? `Last trained: ${formatRelativeDay(last)}` : undefined} home="/progress" />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 80 }}>
        {data.trained.length === 0 ? (
          <Empty icon="barbell-outline" title={`No ${name.toLowerCase()} yet`} body="Do one of its exercises in a workout, and your sets and bests show up here." action={find} />
        ) : (
          <Grid>
            <Cell wide={12}>
              <View style={s.stats}>
                <Stat live label="Sets, last 30 days" value={String(data.month)} accent />
                <Stat live label="30 days before" value={String(data.monthBefore)} />
              </View>
            </Cell>
            <Cell wide={6}>
              <Section title="Sets per week">
                <WeekBars muscle={muscle} height={app ? undefined : 200} />
              </Section>
            </Cell>
            <Cell wide={6}>
              <Section title="Exercises you do">
                <LiftList lifts={data.exercises} />
              </Section>
            </Cell>
            <Cell wide={12}>
              <View style={[s.actions, app && { marginTop: space.lg }]}>
                <Button
                  label={data.trained.length === 1 ? "See 1 workout" : `See all ${data.trained.length} workouts`}
                  icon="time-outline"
                  onPress={() => router.push({ pathname: "/history", params: { muscle } })}
                />
                {find}
                <Text style={[font.small, { textAlign: "center" }]}>Each set counts for its exercise's main muscle.</Text>
              </View>
            </Cell>
          </Grid>
        )}
      </ScrollView>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  stats: { flexDirection: "row", gap: space.sm },
  actions: { gap: space.md, width: "100%", maxWidth: 440, alignSelf: "center" },
}));
