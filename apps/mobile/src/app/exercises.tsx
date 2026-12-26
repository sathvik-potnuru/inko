/**
 * The exercise library. Opened with ?for=workout or ?for=routine it picks
 * exercises to add; otherwise tapping one opens its history.
 */
import type { MuscleGroup } from "@inko/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "../components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Chip, Icon, IconButton } from "../components/ui";
import { MUSCLE_GROUPS, MUSCLE_LABEL, searchExercises } from "../lib/exercises";
import { exerciseHistory } from "../lib/stats";
import { useStore } from "../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../theme";

export default function Exercises() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { for: target } = useLocalSearchParams<{ for?: "workout" | "routine" }>();
  const picking = target === "workout" || target === "routine";
  const workouts = useStore((s) => s.workouts);
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<MuscleGroup | null>(null);
  const [picked, setPicked] = useState<string[]>([]);

  const list = searchExercises(query, muscle);
  const timesDone = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of list) counts.set(e.id, exerciseHistory(workouts, e.id).length);
    return counts;
  }, [list, workouts]);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/train"));
  const add = () => {
    const store = useStore.getState();
    if (target === "workout") store.addExercises(picked);
    else store.addExercisesToDraft(picked);
    close();
  };

  return (
    <View style={[s.page, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton name="close" label="Close" onPress={close} size={24} color={colors.text} />
        <Text style={[font.heading, { flex: 1 }]}>{picking ? "Add exercises" : "Exercises"}</Text>
      </View>

      <View style={s.search}>
        <Icon name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search, like bench or squat"
          placeholderTextColor={colors.textFaint}
          style={s.searchInput}
          autoCorrect={false}
        />
      </View>

      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          <Chip label="All" active={muscle === null} onPress={() => setMuscle(null)} />
          {MUSCLE_GROUPS.map((m) => (
            <Chip key={m} label={MUSCLE_LABEL[m]} active={muscle === m} onPress={() => setMuscle(muscle === m ? null : m)} color={muscleColors[m]} />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={list}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 120 }}
        ListEmptyComponent={<Text style={[font.small, { textAlign: "center", marginTop: space.xl }]}>No exercise matches "{query}".</Text>}
        renderItem={({ item }) => {
          const on = picked.includes(item.id);
          const done = timesDone.get(item.id) ?? 0;
          return (
            <Pressable
              onPress={() =>
                picking ? setPicked(on ? picked.filter((p) => p !== item.id) : [...picked, item.id]) : router.push(`/exercise/${item.id}`)
              }
              style={({ pressed }) => [s.row, on && s.rowOn, pressed && { opacity: 0.7 }]}
            >
              <View style={[s.badge, { backgroundColor: `${muscleColors[item.muscleGroup]}22` }]}>
                <Text style={[s.badgeText, { color: muscleColors[item.muscleGroup] }]}>{item.name[0]}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={font.body}>{item.name}</Text>
                <Text style={font.small}>
                  {MUSCLE_LABEL[item.muscleGroup]}
                  {done > 0 ? ` · done ${done}×` : ""}
                </Text>
              </View>
              {picking ? (
                <Icon name={on ? "checkmark-circle" : "ellipse-outline"} size={24} color={on ? colors.accent : colors.textFaint} />
              ) : (
                <Icon name="chevron-forward" size={18} color={colors.textFaint} />
              )}
            </Pressable>
          );
        }}
      />

      {picking && picked.length > 0 ? (
        <View style={[s.footer, { paddingBottom: insets.bottom + space.md }]}>
          <Button
            label={`Add ${picked.length} exercise${picked.length > 1 ? "s" : ""}`}
            variant="primary"
            onPress={add}
          />
        </View>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, marginBottom: space.sm },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    marginHorizontal: space.lg,
    paddingHorizontal: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
  },
  searchInput: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 12 },
  chips: { gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, paddingHorizontal: space.sm, borderRadius: radius.md },
  rowOn: { backgroundColor: colors.accentSoft },
  badge: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  badgeText: { fontWeight: "800", fontSize: 16 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, padding: space.lg, backgroundColor: colors.bg },
}));
