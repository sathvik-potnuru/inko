/** Home on the website. The app's Home stays bare; a wide window has room to show the week at once. */
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { exerciseById, exerciseKind, MUSCLE_GROUPS, MUSCLE_LABEL } from "../../lib/exercises";
import { formatVolume } from "../../lib/format";
import { useLayout } from "../../lib/layout";
import { allPRs, daysThisWeek, setsPerMuscle, streakHint, trainedDays, TREND_DAYS, weeklyTotals, weekStart, weekStreak } from "../../lib/stats";
import type { Workout } from "../../lib/types";
import { useSpeakSet, useStartWorkout } from "../../lib/useStartWorkout";
import { voiceAvailable } from "../../lib/voiceApi";
import { useStore } from "../../store";
import { colors, font, muscleColors, radius, scene, space, themedStyles } from "../../theme";
import { Donut, Ring } from "../charts";
import { ExerciseTrend } from "../ExerciseTrend";
import { InkoIntro } from "../InkoIntro";
import { PrList, TrainingCalendar, VolumeBars } from "../ProgressParts";
import { ChalkLine, PlateLines } from "../Chalk";
import { PreviousWorkouts } from "../PreviousWorkouts";
import { Text } from "../Text";
import { Button, Icon, Screen } from "../ui";
import { Cell, Grid, Section } from "./Grid";

const DAY_MS = 86_400_000;

function greeting(hour: number): string {
  return hour >= 4 && hour < 12 ? "Good morning" : hour >= 12 && hour < 17 ? "Good afternoon" : "Good evening";
}

/** The weighted exercise done in the most workouts lately. */
function mostDone(workouts: Workout[]): string | null {
  const counts = new Map<string, number>();
  for (const w of workouts) {
    if (Date.now() - new Date(w.startedAt).getTime() > TREND_DAYS * DAY_MS) continue;
    for (const e of w.exercises) if (exerciseKind(e.exerciseId) === "weight_reps") counts.set(e.exerciseId, (counts.get(e.exerciseId) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

export function HomePage() {
  const router = useRouter();
  const start = useStartWorkout();
  const workouts = useStore((st) => st.workouts);
  const routines = useStore((st) => st.routines);
  const goal = useStore((st) => st.profile.weeklyGoal);
  const data = useMemo(
    () => ({
      done: daysThisWeek(workouts),
      streak: weekStreak(workouts, goal),
      trained: trainedDays(workouts),
      prs: allPRs(workouts),
      muscles: setsPerMuscle(workouts, new Date(Date.now() - 30 * DAY_MS)),
      top: mostDone(workouts),
    }),
    [workouts, goal],
  );
  const left = goal - data.done;
  const muscles = MUSCLE_GROUPS.filter((m) => data.muscles[m] > 0).sort((a, b) => data.muscles[b] - data.muscles[a]);

  return (
    <Screen>
      <Grid>
        <Cell wide={12}>
          <Hero prsThisWeek={data.prs.filter((p) => new Date(p.at) >= weekStart(new Date())).length} />
        </Cell>

        <Cell wide={4} medium={6}>
          <Section title="Weekly goal" style={s.center}>
            <Ring value={data.done} max={goal} size={148} stroke={14} label={`${data.done}/${goal}`} />
            <Text style={[font.small, { textAlign: "center" }]}>
              {streakHint(data.streak, data.done, goal) ??
                `${left > 0 ? `${left} more ${left === 1 ? "day" : "days"} to go` : "Goal reached"} · ${data.streak}-week streak`}
            </Text>
          </Section>
        </Cell>
        <Cell wide={4} medium={6}>
          <Section title="Sets per muscle, 30 days" style={s.muscles}>
            {muscles.length ? (
              <>
                <Donut parts={muscles.map((m) => ({ value: data.muscles[m], color: muscleColors[m]! }))} size={132} />
                <View style={s.legend}>
                  {muscles.map((m) => (
                    <Pressable key={m} accessibilityRole="button" accessibilityLabel={`${MUSCLE_LABEL[m]}: ${data.muscles[m]} sets`} hitSlop={3} onPress={() => router.push(`/muscle/${m}`)} style={({ pressed }) => [s.legendRow, pressed && { opacity: 0.6 }]}>
                      <View style={[s.dot, { backgroundColor: muscleColors[m] }]} />
                      <Text style={[font.small, { flex: 1, color: colors.text }]}>{MUSCLE_LABEL[m]}</Text>
                      <Text style={font.small}>{data.muscles[m]}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : (
              <Text style={font.small}>Finish a workout to see which muscles you trained.</Text>
            )}
          </Section>
        </Cell>
        <Cell wide={4} medium={12}>
          <Section title="Routines" right={<Button small variant="ghost" label="See all" onPress={() => router.dismissTo("/train")} />}>
            {routines.length === 0 ? (
              <Button label="Make your first routine" icon="add" variant="outline" onPress={() => router.push("/routine/new")} />
            ) : (
              routines.slice(0, 4).map((r, i) => (
                <View key={r.id} style={[s.routine, i > 0 && s.line]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[font.body, { fontWeight: "700" }]} numberOfLines={1}>
                      {r.name}
                    </Text>
                    <Text style={font.small} numberOfLines={1}>
                      {r.exercises.map((e) => exerciseById(e.exerciseId).name).join(", ") || "No exercises yet"}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Start ${r.name}`}
                    onPress={() => start(r.id)}
                    style={({ pressed }) => [s.play, pressed && { opacity: 0.75 }]}
                  >
                    <Icon name="play" size={16} color={colors.onAccent} />
                  </Pressable>
                </View>
              ))
            )}
          </Section>
        </Cell>

        <Cell wide={6} medium={6}>
          <Section title="Volume per week">
            {workouts.length ? <VolumeBars height={170} /> : <Text style={font.small}>The weight you lift each week shows up here.</Text>}
          </Section>
        </Cell>
        <Cell wide={6} medium={6}>
          <Section
            title={data.top ? exerciseById(data.top).name : "Your main lift"}
            right={data.top ? <Button small variant="ghost" label="Details" onPress={() => router.push(`/exercise/${data.top}`)} /> : undefined}
          >
            {data.top ? (
              <ExerciseTrend exerciseId={data.top} plain />
            ) : (
              <Text style={font.small}>The exercise you do most shows up here with its estimated max.</Text>
            )}
          </Section>
        </Cell>

        <Cell wide={6} medium={6}>
          <Section title="Previous workouts" right={workouts.length ? <Button small variant="ghost" label="See all" onPress={() => router.push("/history")} /> : undefined}>
            {workouts.length ? <PreviousWorkouts /> : <Text style={font.small}>Finish a workout and its lifts show up here.</Text>}
          </Section>
        </Cell>
        <Cell wide={6} medium={6}>
          <Section title="Recent PRs">
            <PrList prs={data.prs} />
          </Section>
        </Cell>
        <Cell wide={12}>
          <Section title="Calendar">
            <TrainingCalendar trained={data.trained} />
          </Section>
        </Cell>
      </Grid>
    </Screen>
  );
}

/** The gym from Home's opening, with the greeting, this week's numbers and the way to start. Dark in both themes. */
function Hero({ prsThisWeek }: { prsThisWeek: number }) {
  const router = useRouter();
  const beside = useLayout() !== "narrow";
  const start = useStartWorkout();
  const speak = useSpeakSet();
  const profile = useStore((st) => st.profile);
  const active = useStore((st) => st.active);
  const week = weeklyTotals(
    useStore((st) => st.workouts),
    1,
  )[0]!;
  const numbers = [
    [String(week.workouts), week.workouts === 1 ? "workout" : "workouts"],
    [formatVolume(week.volumeKg, profile.unit), "lifted"],
    [String(prsThisWeek), prsThisWeek === 1 ? "PR" : "PRs"],
  ];
  return (
    <View style={[s.hero, beside && { flexDirection: "row-reverse", alignItems: "center" }]}>
      <PlateLines color={scene.ball} opacity={0.14} size={beside ? 420 : 240} />
      <View style={beside ? { flex: 1, maxWidth: 560 } : { width: "100%" }}>
        <InkoIntro stay />
      </View>
      <View style={[s.heroText, beside && { flex: 1 }]}>
        <View style={{ gap: space.xs }}>
          <Text style={s.hello} accessibilityRole="header">
            {greeting(new Date().getHours())}, {profile.name}
          </Text>
          <ChalkLine width={230} color={scene.ball} />
        </View>
        <View style={{ gap: space.xs }}>
          <Text style={s.numberLabel}>This week</Text>
          <View style={s.numbers}>
            {numbers.map(([value, label]) => (
              <View key={label}>
                <Text style={s.number}>{value}</Text>
                <Text style={s.numberLabel}>{label}</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={s.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => (active ? router.push("/workout") : start())}
            style={({ pressed }) => [s.startButton, pressed && { opacity: 0.8 }]}
          >
            <Icon name="play" size={18} color={scene.bg} />
            <Text style={s.startText} numberOfLines={1}>
              {active ? `Resume ${active.name}` : "Start workout"}
            </Text>
          </Pressable>
          {voiceAvailable ? (
            <Pressable accessibilityRole="button" onPress={() => speak("hands_free")} style={({ pressed }) => [s.handsFree, pressed && { opacity: 0.8 }]}>
              <Icon name="headset" size={18} color={scene.ball} />
              <Text style={s.handsFreeText}>{active ? "Continue hands-free" : "Start hands-free"}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  hero: { borderRadius: radius.lg, overflow: "hidden", backgroundColor: scene.bg, borderWidth: 1, borderColor: colors.border },
  heroText: { padding: space.xl, gap: space.xl },
  hello: { color: scene.text, fontSize: 30, lineHeight: 40, fontWeight: "800" },
  numbers: { flexDirection: "row", flexWrap: "wrap", columnGap: space.xl, rowGap: space.sm },
  number: { color: scene.text, fontSize: 24, lineHeight: 32, fontWeight: "800", fontVariant: ["tabular-nums"] },
  numberLabel: { color: scene.muted, fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  startButton: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    backgroundColor: scene.ball,
  },
  startText: { flexShrink: 1, color: scene.bg, fontSize: 16, fontWeight: "700" },
  handsFree: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: scene.line,
  },
  handsFreeText: { color: scene.text, fontSize: 16, fontWeight: "600" },
  center: { alignItems: "center", justifyContent: "center", gap: space.lg },
  muscles: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: space.lg },
  legend: { flex: 1, minWidth: 110, gap: 6 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  dot: { width: 9, height: 9, borderRadius: 5 },
  routine: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: space.md },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  play: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", paddingLeft: 2, backgroundColor: colors.accent },
}));
