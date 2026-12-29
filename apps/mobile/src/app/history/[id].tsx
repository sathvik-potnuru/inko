/** A finished workout. Opened with ?summary=1 right after finishing, it celebrates first. */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo } from "react";
import { ScrollView, View } from "react-native";
import { Text } from "../../components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ring } from "../../components/charts";
import { DeleteWorkout } from "../../components/DeleteWorkout";
import { EquipmentBadge } from "../../components/ExerciseDemo";
import { PostWorkout } from "../../components/PostWorkout";
import { RecapPlayer } from "../../components/RecapPlayer";
import { useLog } from "../../components/RecapParts";
import { Button, Card, Empty, Icon, IconButton, SectionTitle, Stat, usePageStyle } from "../../components/ui";
import { Cell, Grid, Section } from "../../components/web/Grid";
import { useDemo } from "../../lib/demoMode";
import { wordsIn } from "../../lib/greetings";
import { guideRef } from "../../lib/guideTargets";
import { useLayout } from "../../lib/layout";
import { exerciseById, exerciseKind, MUSCLE_LABEL } from "../../lib/exercises";
import { formatDate, formatDuration, formatNumber, formatSeconds, formatVolume, toDisplayWeight } from "../../lib/format";
import { makeRecap } from "../../lib/recap";
import { goalResult, goalText, hasGoal, resultText, workoutGoals } from "../../lib/goals";
import { notify } from "../../lib/platform";
import { dayKey, doneSets, formatPR, PR_LABEL, workoutDurationSeconds, workoutPRs, workoutSetCount, workoutVolume } from "../../lib/stats";
import type { Unit, WorkoutSet } from "../../lib/types";
import { useStore } from "../../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../../theme";

function setText(s: WorkoutSet, exerciseId: string, unit: Unit): string {
  const kind = exerciseKind(exerciseId);
  if (kind === "duration") return formatSeconds(s.seconds ?? 0);
  if (kind === "reps") return `${s.reps ?? 0} reps`;
  return `${formatNumber(toDisplayWeight(s.weightKg ?? 0, unit))} ${unit} × ${s.reps ?? 0}`;
}

export default function WorkoutDetail() {
  const { id, summary } = useLocalSearchParams<{ id: string; summary?: string }>();
  const router = useRouter();
  const app = useLayout() === "app";
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const workouts = useStore((s) => s.workouts);
  const demo = useDemo((st) => st.on);
  const unit = useStore((s) => s.profile.unit);
  const language = useStore((s) => s.language);
  const workout = workouts.find((w) => w.id === id);
  const log = useLog();
  const wanted = useStore((s) => s.recap.afterWorkout);
  const day = workout && dayKey(workout.startedAt);
  const recap = useMemo(() => (summary && wanted && day ? makeRecap("day", day, log) : null), [summary, wanted, day, log]);
  const close = () => (summary || !router.canGoBack() ? router.replace("/") : router.back());

  if (!workout) {
    return (
      <View style={[s.page, { paddingTop: insets.top + space.xl }]}>
        <Empty icon="alert-circle-outline" title="Workout not found" body="It may have been deleted." action={<Button label="Back" onPress={close} />} />
      </View>
    );
  }

  const prs = workoutPRs(workout, workouts);
  const muscles = new Map<string, number>();
  for (const e of workout.exercises) {
    const m = exerciseById(e.exerciseId).muscleGroup;
    muscles.set(m, (muscles.get(m) ?? 0) + doneSets(e.sets).length);
  }
  const goals = workoutGoals(workout);
  const totalSets = workoutSetCount(workout);
  const count = workouts.filter((w) => w.startedAt <= workout.startedAt).length;

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton name={summary ? "close" : "chevron-back"} label="Close" onPress={close} size={24} color={colors.text} />
        <Text style={[font.heading, { flex: 1 }]} numberOfLines={1}>
          {summary ? "Workout complete" : workout.name}
        </Text>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: space.lg, paddingBottom: 80 }}>
        {summary ? (
          <View style={s.hero}>
            <Icon name="trophy" size={40} color={colors.accent} />
            <Text style={font.title}>{`${wordsIn(language).praise} Workout #${count}`}</Text>
            <Text style={font.small}>{workout.name}</Text>
          </View>
        ) : (
          <Text style={[font.small, { marginBottom: space.md }]}>{formatDate(workout.startedAt)}</Text>
        )}

        {recap ? (
          <View style={s.story}>
            <RecapPlayer recap={recap} />
            <Button small variant="ghost" label="Share this, or choose when it shows" onPress={() => router.push(`/recap?of=day&key=${recap.key}`)} />
          </View>
        ) : null}

        <Grid>
          <Cell wide={5}>
            <View>
              <View style={s.stats}>
                <Stat live label="Duration" value={formatDuration(workoutDurationSeconds(workout))} />
                <Stat live label="Volume" value={formatVolume(workoutVolume(workout), unit)} />
              </View>
              <View style={[s.stats, { marginTop: space.sm }]}>
                <Stat live label="Sets" value={String(totalSets)} />
                <Stat live ref={guideRef("records")} label="PRs" value={String(prs.length)} accent={prs.length > 0} />
              </View>

              {goals ? (
                <Card style={s.goals}>
                  <Ring value={goals.met} max={goals.planned} label={`${goals.met}/${goals.planned}`} size={72} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={font.heading}>{goals.met === goals.planned ? "Every goal reached" : `${goals.met} of ${goals.planned} goals reached`}</Text>
                    <Text style={font.small}>
                      {[
                        goals.done > goals.met ? `${goals.done - goals.met} done below the goal` : "",
                        goals.planned > goals.done ? `${goals.planned - goals.done} planned but not done` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ") || "You did everything you planned."}
                    </Text>
                  </View>
                </Card>
              ) : null}
            </View>
            {/* A made-up workout must not reach real people. */}
            {demo ? null : (
              <Section title="Share it" fill={false}>
                <PostWorkout workoutId={workout.id} />
              </Section>
            )}
            {prs.length > 0 ? (
              <Section title="New PRs" fill={false} style={{ gap: space.sm }}>
                {prs.map((pr, i) => (
                  <View key={i} style={s.pr}>
                    <Icon name="trophy-outline" size={18} color={colors.accent} />
                    <View style={{ flex: 1 }}>
                      <Text style={font.body}>{exerciseById(pr.exerciseId).name}</Text>
                      <Text style={font.small}>{PR_LABEL[pr.kind]}</Text>
                    </View>
                    <Text style={[font.body, { color: colors.accent, fontWeight: "700" }]}>{formatPR(pr, unit)}</Text>
                  </View>
                ))}
              </Section>
            ) : null}

            <Section title="Muscles" fill={false} style={{ gap: space.sm }}>
              {[...muscles.entries()].map(([m, n]) => (
                <View key={m} style={s.muscle}>
                  <Text style={[font.small, { width: 80, color: colors.text }]}>{MUSCLE_LABEL[m as keyof typeof MUSCLE_LABEL]}</Text>
                  <View style={s.track}>
                    <View style={[s.fill, { width: `${(n / totalSets) * 100}%`, backgroundColor: muscleColors[m] }]} />
                  </View>
                  <Text style={[font.small, { width: 52, textAlign: "right" }]}>
                    {n} {n === 1 ? "set" : "sets"}
                  </Text>
                </View>
              ))}
            </Section>
          </Cell>
          <Cell wide={7}>
            {app ? <SectionTitle>Exercises</SectionTitle> : null}
            {workout.exercises.map((e) => (
              <Card key={e.id} style={app && { marginBottom: space.md }} onPress={() => router.push(`/exercise/${e.exerciseId}`)}>
                <View style={s.exercise}>
                  <EquipmentBadge exerciseId={e.exerciseId} size={42} />
                  <Text style={[font.heading, { flex: 1 }]}>{exerciseById(e.exerciseId).name}</Text>
                </View>
                {e.notes ? <Text style={[font.small, { marginBottom: 6 }]}>{e.notes}</Text> : null}
                <View style={s.sets}>
                  {e.sets.map((st) => (
                    <View key={st.id} style={s.set}>
                      {st.type !== "normal" ? (
                        <Text style={font.tiny}>{st.type === "warmup" ? "Warm-up" : st.type === "failure" ? "Failure" : "Drop set"}</Text>
                      ) : null}
                      <Text style={s.setText}>{setText(st, e.exerciseId, unit)}</Text>
                      {hasGoal(st.goal) ? (
                        <Text style={[font.tiny, { color: goalResult(st)?.met ? colors.success : colors.warmup }]}>
                          {goalResult(st)?.met
                            ? "Goal reached"
                            : `Goal ${goalText(st.goal, e.exerciseId, unit)} · ${goalResult(st) ? resultText(goalResult(st)!, unit) : "not done"}`}
                        </Text>
                      ) : null}
                    </View>
                  ))}
                </View>
              </Card>
            ))}

            {workout.routineId === null ? (
              <Button
                label="Save as routine"
                icon="clipboard-outline"
                onPress={() => {
                  const rid = useStore.getState().routineFromWorkout(workout.id);
                  if (rid) notify("Routine saved", `"${workout.name}" is in Train now.`);
                }}
              />
            ) : null}
            {summary ? (
              <Button label="Done" variant="primary" style={{ marginTop: space.md }} onPress={close} />
            ) : (
              <DeleteWorkout workout={workout} onDeleted={close} />
            )}
          </Cell>
        </Grid>
      </ScrollView>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  hero: { alignItems: "center", gap: space.xs, paddingVertical: space.lg, marginBottom: space.md },
  story: { gap: space.sm, alignItems: "center", marginBottom: space.lg },
  stats: { flexDirection: "row", gap: space.sm },
  goals: { flexDirection: "row", alignItems: "center", gap: space.lg, marginTop: space.sm },
  pr: { flexDirection: "row", alignItems: "center", gap: space.md },
  muscle: { flexDirection: "row", alignItems: "center", gap: space.sm },
  track: { flex: 1, height: 8, borderRadius: radius.pill, backgroundColor: colors.cardRaised, overflow: "hidden" },
  fill: { height: 8, borderRadius: radius.pill },
  exercise: { flexDirection: "row", alignItems: "center", gap: space.md, marginBottom: space.md },
  sets: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  set: { justifyContent: "center", paddingVertical: 8, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: colors.cardRaised },
  setText: { color: colors.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
}));
