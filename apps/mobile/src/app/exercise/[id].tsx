/** One exercise: the last two months, all-time best and every past set. */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "../../components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CustomExerciseForm } from "../../components/CustomExerciseForm";
import { ExerciseDemo } from "../../components/ExerciseDemo";
import { ExerciseTrend } from "../../components/ExerciseTrend";
import { Card, Empty, IconButton, usePageStyle } from "../../components/ui";
import { Cell, Grid, Section } from "../../components/web/Grid";
import { customExercise, exerciseById, exerciseKind, MUSCLE_LABEL } from "../../lib/exercises";
import { formatDate, formatNumber, formatSeconds, formatWeight, toDisplayWeight } from "../../lib/format";
import { useLayout } from "../../lib/layout";
import { CUES, MOVES } from "../../lib/moves";
import { bestsOf, exerciseHistory } from "../../lib/stats";
import { useStore } from "../../store";
import { colors, font, radius, space, themedStyles } from "../../theme";

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const app = useLayout() === "app";
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const workouts = useStore((s) => s.workouts);
  const unit = useStore((s) => s.profile.unit);
  useStore((s) => s.customExercises);
  const [demoWidth, setDemoWidth] = useState(260);
  const [editing, setEditing] = useState(false);
  const exercise = exerciseById(id);
  const own = customExercise(id);
  const kind = exerciseKind(id);
  const history = exerciseHistory(workouts, id);
  const bests = bestsOf(history.flatMap((h) => h.sets));
  const allTime =
    kind === "reps"
      ? bests.mostReps && `${bests.mostReps} reps`
      : kind === "duration"
        ? bests.longestSeconds && formatSeconds(bests.longestSeconds)
        : bests.heaviestKg &&
          `${formatWeight(bests.heaviestKg, unit)}${bests.bestEstimatedMaxKg ? `, estimated max ${formatWeight(bests.bestEstimatedMaxKg, unit)}` : ""}`;

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton
          name="chevron-back"
          label="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/train"))}
          size={24}
          color={colors.text}
        />
        <View style={{ flex: 1 }}>
          <Text style={font.heading}>{exercise.name}</Text>
          <Text style={font.small}>{MUSCLE_LABEL[exercise.muscleGroup]}</Text>
        </View>
        {own && !own.removed ? <IconButton name="create-outline" label="Edit exercise" onPress={() => setEditing(true)} size={22} color={colors.text} /> : null}
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 80 }}>
        <Grid>
          {MOVES[id] ? (
            <Cell wide={5}>
              <View style={[s.demo, !app && s.demoWide]} onLayout={(e) => setDemoWidth(e.nativeEvent.layout.width)}>
                <ExerciseDemo exerciseId={id} width={demoWidth} />
                <Text style={[font.small, { textAlign: "center", padding: space.md }]}>{CUES[id]}</Text>
              </View>
            </Cell>
          ) : null}
          <Cell wide={MOVES[id] ? 7 : 12}>
            {history.length === 0 ? (
              <Empty icon="analytics-outline" title="No history yet" body={`Do ${exercise.name} in a workout and your bests and chart show up here.`} />
            ) : (
              <View>
                <ExerciseTrend exerciseId={id} />
                {allTime ? <Text style={[font.small, { marginTop: space.md }]}>All-time best: {allTime}</Text> : null}
              </View>
            )}
          </Cell>
          {history.length > 0 ? (
            <Cell wide={12}>
              <Section title="History" bare>
                <View style={!app && s.histGrid}>
                  {history.map((h) => (
                    <Card key={h.workout.id} style={app ? { marginBottom: space.md } : s.histCard} onPress={() => router.push(`/history/${h.workout.id}`)}>
                      <View style={s.histHead}>
                        <Text style={font.body}>{h.workout.name}</Text>
                        <Text style={font.small}>{formatDate(h.workout.startedAt)}</Text>
                      </View>
                      {h.sets.map((st, i) => (
                        <Text key={st.id} style={[font.small, font.number, { color: colors.text }]}>
                          {st.type === "warmup" ? "W" : i + 1}
                          {"   "}
                          {kind === "duration"
                            ? formatSeconds(st.seconds ?? 0)
                            : kind === "reps"
                              ? `${st.reps ?? 0} reps`
                              : `${formatNumber(toDisplayWeight(st.weightKg ?? 0, unit))} ${unit} × ${st.reps ?? 0}`}
                        </Text>
                      ))}
                    </Card>
                  ))}
                </View>
              </Section>
            </Cell>
          ) : null}
        </Grid>
      </ScrollView>
      {editing ? <CustomExerciseForm id={id} onClose={() => setEditing(false)} /> : null}
    </View>
  );
}

const s = themedStyles(() => ({
  demo: { alignSelf: "center", width: 260, marginBottom: space.lg, borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.card },
  demoWide: { alignSelf: "center", width: "100%", maxWidth: 460, marginBottom: 0 },
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  histGrid: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  histCard: { flexGrow: 1, flexBasis: 240, maxWidth: 420, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.cardRaised },
  histHead: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
}));
