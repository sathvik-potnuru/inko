/** Home on the website. The app's Home stays bare; a wide window has room to show the week at once. */
import { useRouter } from "expo-router";
import { useMemo } from "react";
import { Pressable, View } from "react-native";
import { exerciseById, exerciseKind, MUSCLE_GROUPS, MUSCLE_LABEL } from "../../lib/exercises";
import { useLayout } from "../../lib/layout";
import { allPRs, setsPerMuscle, TREND_DAYS } from "../../lib/stats";
import type { Workout } from "../../lib/types";
import { useStartWorkout } from "../../lib/useStartWorkout";
import { useStore } from "../../store";
import { colors, font, muscleColors, radius, scene, space, themedStyles } from "../../theme";
import { Donut } from "../charts";
import { ExerciseTrend } from "../ExerciseTrend";
import { InkoIntro } from "../InkoIntro";
import { dayPart } from "../../lib/greeter";
import { PrList, TrainingCalendar, VolumeBars } from "../ProgressParts";
import { NextUp } from "../NextUp";
import { RoutinePoster } from "../RoutinePoster";
import { ThisWeek } from "../ThisWeek";
import { RecapDue } from "../RecapParts";
import { PreviousWorkouts } from "../PreviousWorkouts";
import { Text } from "../Text";
import { Button, Screen } from "../ui";
import { Cell, Grid, Section } from "./Grid";

const DAY_MS = 86_400_000;

const greeting = (hour: number) => `Good ${dayPart(hour)}`;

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
  const data = useMemo(
    () => ({
      prs: allPRs(workouts),
      muscles: setsPerMuscle(workouts, new Date(Date.now() - 30 * DAY_MS)),
      top: mostDone(workouts),
    }),
    [workouts],
  );
  const muscles = MUSCLE_GROUPS.filter((m) => data.muscles[m] > 0).sort((a, b) => data.muscles[b] - data.muscles[a]);

  return (
    <Screen>
      <RecapDue />
      <Grid>
        <Cell wide={12}>
          <Hero />
        </Cell>
        <Cell wide={12}>
          <ThisWeek />
        </Cell>
        <Cell wide={12}>
          <Section title="Routines" right={<Button small variant="ghost" label="See all" onPress={() => router.dismissTo("/train")} />}>
            {routines.length === 0 ? (
              <Button label="Make your first routine" icon="add" variant="outline" onPress={() => router.push("/routine/new")} />
            ) : (
              <View style={s.posters}>
                {routines.slice(0, 3).map((r) => (
                  <View key={r.id} style={s.poster}>
                    <RoutinePoster routine={r} height={176} openLabel={`Start ${r.name}`} onOpen={() => start(r.id)} />
                  </View>
                ))}
              </View>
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
          <Section title="Sets per muscle, 30 days" style={s.muscles}>
            {muscles.length ? (
              <>
                <Donut parts={muscles.map((m) => ({ value: data.muscles[m], color: muscleColors[m]! }))} size={148} />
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
        <Cell wide={12}>
          <Section title="Recent PRs">
            <PrList prs={data.prs} />
          </Section>
        </Cell>
        <Cell wide={12}>
          <Section title="Calendar">
            <TrainingCalendar />
          </Section>
        </Cell>
      </Grid>
    </Screen>
  );
}

/** The gym from Home's opening, with what to train now beside it. Dark in both themes. */
function Hero() {
  const beside = useLayout() !== "narrow";
  const name = useStore((st) => st.profile.name);
  return (
    <View style={[s.hero, beside && { flexDirection: "row-reverse", alignItems: "center" }]}>
      <View style={beside ? { flex: 1, maxWidth: 560 } : s.above}>
        <InkoIntro stay />
      </View>
      <View style={[s.heroText, beside ? { flex: 1 } : s.heroTextNarrow]}>
        <NextUp onPicture hello={`${greeting(new Date().getHours())}, ${name}`} />
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  hero: { borderRadius: radius.lg, overflow: "hidden", backgroundColor: scene.bg, borderWidth: 1, borderColor: colors.border },
  /** On a phone the picture loses its empty top and foot, so this week still shows below. */
  above: { width: "100%", marginTop: -34, marginBottom: -34 },
  heroText: { padding: space.xl, gap: space.xl },
  heroTextNarrow: { padding: space.lg },
  posters: { flexDirection: "row", flexWrap: "wrap", gap: space.lg },
  poster: { flexGrow: 1, flexBasis: 280 },
  muscles: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: space.lg },
  legend: { flex: 1, minWidth: 110, gap: 6 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  dot: { width: 9, height: 9, borderRadius: 5 },
}));
