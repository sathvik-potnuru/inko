import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { GymFloor } from "../../components/GymFloor";
import { PlanCard } from "../../components/PlanCard";
import { TodayCard } from "../../components/TodayCard";
import { ScanTiles } from "../../components/ScanTiles";
import { Text } from "../../components/Text";
import { Button, Chip, Empty, Icon, Screen, SectionTitle } from "../../components/ui";
import { Cell, Grid, Section } from "../../components/web/Grid";
import { exerciseById, MUSCLE_GROUPS, MUSCLE_LABEL, searchExercises } from "../../lib/exercises";
import { namesOf, stationsFor } from "../../lib/gymFloor";
import { useLayout } from "../../lib/layout";
import { CALISTHENICS_NAME, calisthenicsRoutine } from "../../lib/sampleRoutines";
import type { Routine } from "../../lib/types";
import { voiceAvailable } from "../../lib/voiceApi";
import { useStartWorkout } from "../../lib/useStartWorkout";
import { useStore } from "../../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../../theme";

export default function Train() {
  const router = useRouter();
  const start = useStartWorkout();
  const routines = useStore((s) => s.routines);
  useStore((s) => s.customExercises); // Counted in the library.
  const layout = useLayout();
  const web = layout !== "app";

  /** The routine under the pointer, on the website. */
  const [pointed, setPointed] = useState<string | null>(null);

  const calisthenics = routines.some((r) => r.name === CALISTHENICS_NAME) ? null : (
    <Pressable accessibilityRole="button" onPress={() => useStore.getState().addRoutines([calisthenicsRoutine()])} style={({ pressed }) => [s.offer, pressed && { opacity: 0.7 }]}>
      <Icon name="add" size={20} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={[font.body, { fontWeight: "700" }]}>Add Calisthenics</Text>
        <Text style={font.small}>A ready-made routine with only your own weight</Text>
      </View>
    </Pressable>
  );
  const none = (
    <Empty
      icon="clipboard-outline"
      title="No routines yet"
      body="Save the workouts you repeat, like Push day or Leg day, and start them in one tap."
    />
  );
  if (web) {
    return (
      <Screen
        title="Train"
        right={
          <View style={{ flexDirection: "row", gap: space.sm }}>
            {layout === "narrow" ? null : <Button label="Start without a routine" variant="outline" small onPress={() => start()} />}
            <Button label="New routine" icon="add" variant="primary" small onPress={() => router.push("/routine/new")} />
          </View>
        }
      >
        <Grid>
          <Cell wide={7}>
            <Section title="Your gym">
              <Gym routines={routines} pointed={pointed} />
            </Section>
            {voiceAvailable ? <ScanTiles topics={["machine", "routine"]} /> : null}
          </Cell>
          <Cell wide={5}>
            <TodayCard />
            <PlanCard />
            <Section title="Routines">
              {routines.length === 0 ? none : null}
              {routines.map((r, i) => (
                <View key={r.id} onPointerEnter={() => setPointed(r.id)} onPointerLeave={() => setPointed(null)}>
                  <RoutineRow last={i === routines.length - 1} routine={r} onOpen={() => router.push(`/routine/${r.id}`)} onStart={() => start(r.id)} />
                </View>
              ))}
              {calisthenics}
            </Section>
          </Cell>
          {layout === "narrow" ? (
            <Cell wide={12}>
              <Button label="Start without a routine" icon="flash-outline" variant="outline" onPress={() => start()} />
            </Cell>
          ) : null}
          <Cell wide={12}>
            <Section title="Exercise library" right={<Button label="See all" variant="ghost" small onPress={() => router.push("/exercises")} />}>
              <View style={s.muscleLinks}>
                {MUSCLE_GROUPS.map((m) => (
                  <Pressable key={m} accessibilityRole="link" onPress={() => router.push({ pathname: "/exercises", params: { muscle: m } })} style={({ pressed }) => [s.muscleLink, pressed && { opacity: 0.7 }]}>
                    <View style={[s.muscleDot, { backgroundColor: muscleColors[m] }]} />
                    <Text style={[font.body, { fontWeight: "600" }]}>{MUSCLE_LABEL[m]}</Text>
                    <Text style={font.small}>{searchExercises("", m).length}</Text>
                  </Pressable>
                ))}
              </View>
            </Section>
          </Cell>
        </Grid>
      </Screen>
    );
  }

  return (
    <Screen title="Train">
      <Gym routines={routines} />
      <TodayCard />
      <PlanCard />
      {voiceAvailable ? <ScanTiles topics={["machine", "routine"]} /> : null}
      <SectionTitle right={<Button label="New" icon="add" variant="ghost" small onPress={() => router.push("/routine/new")} />}>
        Pick a routine
      </SectionTitle>
      {routines.length === 0 ? (
        none
      ) : (
        routines.map((r) => (
          <RoutineRow key={r.id} routine={r} onOpen={() => router.push(`/routine/${r.id}`)} onStart={() => start(r.id)} />
        ))
      )}
      {calisthenics}

      <Button label="Start without a routine" icon="flash-outline" variant="outline" onPress={() => start()} style={{ marginTop: space.xl }} />

      <Pressable accessibilityRole="button" onPress={() => router.push("/exercises")} style={s.library}>
        <Icon name="search" size={18} color={colors.textMuted} />
        <Text style={s.libraryText}>Exercise library</Text>
        <Icon name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
    </Screen>
  );
}

/** The gym, with a button for each routine that lights up what it uses. */
function Gym({ routines, pointed = null }: { routines: Routine[]; pointed?: string | null }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const routine = routines.find((r) => r.id === (pointed ?? chosen));
  const lit = routine ? stationsFor(routine.exercises.map((e) => e.exerciseId)) : null;
  return (
    <View style={{ gap: space.md }}>
      <GymFloor lit={lit} />
      <Text style={[font.small, { textAlign: "center" }]} accessibilityLiveRegion="polite">
        {!routine ? "Tap any equipment to see how to use it" : lit?.length ? `${routine.name} uses ${namesOf(lit)}` : `${routine.name} has no exercises yet`}
      </Text>
      {routines.length > 0 ? (
        <View style={s.chips}>
          {routines.map((r) => (
            <Chip raised key={r.id} label={r.name} active={routine?.id === r.id} onPress={() => setChosen(chosen === r.id ? null : r.id)} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Tap the row to see or change the routine. The round button starts it. */
function RoutineRow({ routine, last, onOpen, onStart }: { routine: Routine; /** Without the line under it. */ last?: boolean; onOpen: () => void; onStart: () => void }) {
  const sets = routine.exercises.reduce((n, e) => n + e.sets.length, 0);
  return (
    <View style={[s.row, last && { borderBottomWidth: 0 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${routine.name}`} onPress={onOpen} style={{ flex: 1, gap: 6 }}>
        <Text style={s.name} numberOfLines={1}>
          {routine.name}
        </Text>
        <Text style={font.small} numberOfLines={2}>
          {routine.exercises.map((e) => exerciseById(e.exerciseId).name).join(", ") || "No exercises yet"}
        </Text>
        {/* One part per exercise, as wide as its sets and in its muscle's colour. */}
        <View style={s.muscles}>
          {routine.exercises.map((e) => (
            <View
              key={e.id}
              style={{
                flex: Math.max(1, e.sets.length),
                height: 5,
                borderRadius: 3,
                backgroundColor: muscleColors[exerciseById(e.exerciseId).muscleGroup] ?? colors.accent,
              }}
            />
          ))}
        </View>
        <Text style={s.meta}>{sets} sets</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Start ${routine.name}`} onPress={onStart} style={s.play}>
        <Icon name="play" size={18} color={colors.onAccent} />
      </Pressable>
    </View>
  );
}

const s = themedStyles(() => ({
  offer: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md },
  chips: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.sm },
  muscleLinks: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  muscleLink: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.cardRaised },
  muscleDot: { width: 10, height: 10, borderRadius: 5 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    paddingVertical: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  name: { color: colors.text, fontSize: 20, fontWeight: "800" },
  muscles: { flexDirection: "row", gap: 3, marginTop: 4 },
  meta: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  play: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", paddingLeft: 3, backgroundColor: colors.accent },
  library: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.lg, paddingHorizontal: space.xs, marginTop: space.sm },
  libraryText: { flex: 1, color: colors.text, fontSize: 15, fontWeight: "600" },
}));
