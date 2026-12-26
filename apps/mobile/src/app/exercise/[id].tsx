/** One exercise: best numbers, a chart, next-weight suggestion and every past set. */
import { useLocalSearchParams, useRouter } from "expo-router";
import { ScrollView, View } from "react-native";
import { Text } from "../../components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LineChart } from "../../components/charts";
import { Card, Empty, Icon, IconButton, SectionTitle, Stat } from "../../components/ui";
import { exerciseById, exerciseKind, MUSCLE_LABEL } from "../../lib/exercises";
import { formatDate, formatNumber, formatWeight, toDisplayWeight } from "../../lib/format";
import { bestsOf, estimatedMax, exerciseHistory, suggestNext } from "../../lib/stats";
import { useStore } from "../../store";
import { colors, font, space, themedStyles } from "../../theme";

export default function ExerciseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const workouts = useStore((s) => s.workouts);
  const unit = useStore((s) => s.profile.unit);
  const exercise = exerciseById(id);
  const kind = exerciseKind(id);
  const history = exerciseHistory(workouts, id);
  const bests = bestsOf(history.flatMap((h) => h.sets));
  const suggestion = suggestNext(workouts, id);

  // One point per workout, oldest first, last 12 workouts.
  const points = history
    .slice(0, 12)
    .reverse()
    .map((h) => {
      const working = h.sets.filter((s) => s.type !== "warmup");
      if (kind === "duration") return Math.max(0, ...working.map((s) => s.seconds ?? 0));
      if (kind === "reps") return Math.max(0, ...working.map((s) => s.reps ?? 0));
      return Math.max(0, ...working.map((s) => estimatedMax(s.weightKg, s.reps) ?? s.weightKg ?? 0));
    })
    .filter((v) => v > 0);
  const chartTitle = kind === "duration" ? "Longest hold" : kind === "reps" ? "Most reps" : "Best estimated max";
  const fmt = (v: number) => (kind === "weight_reps" ? formatWeight(v, unit) : kind === "reps" ? `${v}` : `${v}s`);

  return (
    <View style={[s.page, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/train"))} size={24} color={colors.text} />
        <View style={{ flex: 1 }}>
          <Text style={font.heading}>{exercise.name}</Text>
          <Text style={font.small}>{MUSCLE_LABEL[exercise.muscleGroup]}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 80 }}>
        {history.length === 0 ? (
          <Empty icon="analytics-outline" title="No history yet" body={`Do ${exercise.name} in a workout and your bests and chart show up here.`} />
        ) : (
          <>
            <View style={s.stats}>
              {kind === "weight_reps" ? (
                <>
                  <Stat label="Heaviest" value={bests.heaviestKg ? formatWeight(bests.heaviestKg, unit) : "–"} />
                  <Stat label="Estimated max" value={bests.bestEstimatedMaxKg ? formatWeight(bests.bestEstimatedMaxKg, unit) : "–"} accent />
                </>
              ) : kind === "reps" ? (
                <Stat label="Most reps" value={String(bests.mostReps ?? "–")} accent />
              ) : (
                <Stat label="Longest hold" value={bests.longestSeconds ? `${bests.longestSeconds}s` : "–"} accent />
              )}
            </View>
            <View style={[s.stats, { marginTop: space.sm }]}>
              {kind === "weight_reps" ? <Stat label="Best set volume" value={bests.bestSetVolumeKg ? formatWeight(bests.bestSetVolumeKg, unit) : "–"} /> : null}
              <Stat label="Workouts" value={String(history.length)} />
            </View>

            {suggestion ? (
              <Card style={[s.suggest, { marginTop: space.lg }]}>
                <Icon name="bulb-outline" size={22} color={colors.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={font.body}>
                    Next time try{" "}
                    <Text style={{ color: colors.accent, fontWeight: "700" }}>
                      {formatWeight(suggestion.weightKg, unit)} × {suggestion.reps}
                    </Text>
                  </Text>
                  <Text style={font.small}>{suggestion.reason}</Text>
                </View>
              </Card>
            ) : null}

            {points.length > 1 ? (
              <>
                <SectionTitle>{chartTitle}</SectionTitle>
                <Card>
                  <LineChart points={points} format={fmt} />
                  {kind === "weight_reps" ? <Text style={[font.tiny, { marginTop: 6 }]}>Estimated from sets of 12 reps or fewer.</Text> : null}
                </Card>
              </>
            ) : null}

            <SectionTitle>History</SectionTitle>
            {history.map((h) => (
              <Card key={h.workout.id} style={{ marginBottom: space.md }} onPress={() => router.push(`/history/${h.workout.id}`)}>
                <View style={s.histHead}>
                  <Text style={font.body}>{h.workout.name}</Text>
                  <Text style={font.small}>{formatDate(h.workout.startedAt)}</Text>
                </View>
                {h.sets.map((st, i) => (
                  <Text key={st.id} style={[font.small, font.number, { color: colors.text }]}>
                    {st.type === "warmup" ? "W" : i + 1}{"   "}
                    {kind === "duration"
                      ? `${st.seconds ?? 0}s`
                      : kind === "reps"
                        ? `${st.reps ?? 0} reps`
                        : `${formatNumber(toDisplayWeight(st.weightKg ?? 0, unit))} ${unit} × ${st.reps ?? 0}`}
                  </Text>
                ))}
              </Card>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  stats: { flexDirection: "row", gap: space.sm },
  suggest: { flexDirection: "row", alignItems: "center", gap: space.md },
  histHead: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
}));
