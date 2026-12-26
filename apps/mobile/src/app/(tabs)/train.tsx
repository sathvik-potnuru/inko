import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "../../components/Text";
import { Button, Empty, Icon, Screen, SectionTitle } from "../../components/ui";
import { exerciseById } from "../../lib/exercises";
import type { Routine } from "../../lib/types";
import { useStartWorkout } from "../../lib/useStartWorkout";
import { useStore } from "../../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../../theme";

export default function Train() {
  const router = useRouter();
  const start = useStartWorkout();
  const routines = useStore((s) => s.routines);

  return (
    <Screen title="Train">
      <SectionTitle right={<Button label="New" icon="add" variant="ghost" small onPress={() => router.push("/routine/new")} />}>
        Pick a routine
      </SectionTitle>
      {routines.length === 0 ? (
        <Empty
          icon="clipboard-outline"
          title="No routines yet"
          body="Save the workouts you repeat, like Push day or Leg day, and start them in one tap."
        />
      ) : (
        routines.map((r) => (
          <RoutineRow key={r.id} routine={r} onOpen={() => router.push(`/routine/${r.id}`)} onStart={() => start(r.id)} />
        ))
      )}

      <Button label="Start without a routine" icon="flash-outline" variant="outline" onPress={() => start()} style={{ marginTop: space.md }} />

      <Pressable accessibilityRole="button" onPress={() => router.push("/exercises")} style={s.library}>
        <Icon name="search" size={18} color={colors.textMuted} />
        <Text style={s.libraryText}>Exercise library</Text>
        <Icon name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
    </Screen>
  );
}

/** Tap the row to see or change the routine. The round button starts it. */
function RoutineRow({ routine, onOpen, onStart }: { routine: Routine; onOpen: () => void; onStart: () => void }) {
  const sets = routine.exercises.reduce((n, e) => n + e.sets.length, 0);
  return (
    <View style={s.row}>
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
        <Icon name="play" size={22} color={colors.onAccent} />
      </Pressable>
    </View>
  );
}

const s = themedStyles(() => ({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
    padding: space.lg,
    marginBottom: space.md,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  name: { color: colors.text, fontSize: 20, fontWeight: "800", letterSpacing: -0.4 },
  muscles: { flexDirection: "row", gap: 3, marginTop: 4 },
  meta: { color: colors.textMuted, fontSize: 12, fontWeight: "600" },
  play: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", paddingLeft: 3, backgroundColor: colors.accent },
  library: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.lg, paddingHorizontal: space.xs, marginTop: space.sm },
  libraryText: { flex: 1, color: colors.text, fontSize: 15, fontWeight: "600" },
}));
