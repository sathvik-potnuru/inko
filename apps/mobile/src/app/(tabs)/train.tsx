import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { Text } from "../../components/Text";
import { Button, Card, Empty, Icon, IconButton, Screen, SectionTitle, type IconName } from "../../components/ui";
import { exerciseById } from "../../lib/exercises";
import { confirm } from "../../lib/platform";
import { useStartWorkout } from "../../lib/useStartWorkout";
import { useStore } from "../../store";
import { colors, font, radius, space, themedStyles } from "../../theme";

export default function Train() {
  const router = useRouter();
  const start = useStartWorkout();
  const routines = useStore((s) => s.routines);

  return (
    <Screen title="Train">
      <Button label="Start empty workout" icon="add" variant="primary" onPress={() => start()} />

      <View style={s.row}>
        <Tile icon="clipboard-outline" label="New routine" onPress={() => router.push("/routine/new")} />
        <Tile icon="search-outline" label="Exercises" onPress={() => router.push("/exercises")} />
      </View>

      <SectionTitle>{`My routines (${routines.length})`}</SectionTitle>
      {routines.length === 0 ? (
        <Empty
          icon="clipboard-outline"
          title="Plan your workouts"
          body="A routine is a saved list of exercises and sets, like Push day or Leg day. Start it with one tap."
          action={<Button small variant="primary" label="Create routine" onPress={() => router.push("/routine/new")} />}
        />
      ) : (
        routines.map((r) => (
          <Card key={r.id} style={s.card}>
            <View style={s.head}>
              <Text style={[font.heading, { flex: 1 }]} numberOfLines={1}>
                {r.name}
              </Text>
              <IconButton name="create-outline" label={`Edit ${r.name}`} onPress={() => router.push(`/routine/${r.id}`)} />
              <IconButton
                name="trash-outline"
                label={`Delete ${r.name}`}
                color={colors.danger}
                onPress={() =>
                  confirm("Delete routine?", `"${r.name}" will be deleted for good. Workouts you already did stay.`, "Delete", () =>
                    useStore.getState().deleteRoutine(r.id),
                  )
                }
              />
            </View>
            <Text style={font.small} numberOfLines={2}>
              {r.exercises.length
                ? r.exercises.map((e) => exerciseById(e.exerciseId).name).join(" · ")
                : "No exercises yet"}
            </Text>
            <Text style={s.meta}>
              {r.exercises.length} exercises · {r.exercises.reduce((n, e) => n + e.sets.length, 0)} sets
            </Text>
            <Button label="Start routine" icon="play" variant="primary" small onPress={() => start(r.id)} style={{ marginTop: space.xs }} />
          </Card>
        ))
      )}
    </Screen>
  );
}

function Tile({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.tile, pressed && { opacity: 0.7 }]}>
      <View style={s.tileIcon}>
        <Icon name={icon} size={18} color={colors.accent} />
      </View>
      <Text style={s.tileText}>{label}</Text>
    </Pressable>
  );
}

const s = themedStyles(() => ({
  row: { flexDirection: "row", gap: space.md, marginTop: space.md },
  tile: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: space.md,
  },
  tileIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.accentSoft, alignItems: "center", justifyContent: "center" },
  tileText: { color: colors.text, fontSize: 15, fontWeight: "600" },
  card: { marginBottom: space.md, gap: space.sm },
  head: { flexDirection: "row", alignItems: "center", gap: 2 },
  meta: { color: colors.textFaint, fontSize: 12, fontWeight: "600" },
}));
