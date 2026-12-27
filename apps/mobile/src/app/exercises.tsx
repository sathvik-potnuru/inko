/**
 * The exercise library. Opened with ?for=workout or ?for=routine it picks
 * exercises to add, and with ?for=plan it picks one for an unclear line; otherwise tapping one opens its history.
 */
import type { MuscleGroup } from "@inko/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "../components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CustomExerciseForm } from "../components/CustomExerciseForm";
import { showDialog } from "../components/Dialog";
import { EquipmentBadge } from "../components/ExerciseDemo";
import { InjuryBadge } from "../components/InjuryBadge";
import { Button, Chip, Icon, IconButton, usePageStyle } from "../components/ui";
import { isCustom, MAX_EXERCISE_NAME, MUSCLE_GROUPS, MUSCLE_LABEL, searchExercises } from "../lib/exercises";
import { useLayout } from "../lib/layout";
import { injuryWarning } from "../lib/injuries";
import { chooseExercise } from "../lib/plan";
import { buzz } from "../lib/platform";
import { exerciseHistory } from "../lib/stats";
import { useStore } from "../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../theme";

export default function Exercises() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { for: target, line, q, muscle: first } = useLocalSearchParams<{ for?: "workout" | "routine" | "plan"; line?: string; q?: string; muscle?: string }>();
  const layout = useLayout();
  const pageStyle = usePageStyle();
  const columns = layout === "wide" ? 3 : layout === "medium" ? 2 : 1;
  /** One exercise for a line of a plan. Tapping it is enough. */
  const forPlan = target === "plan";
  const picking = target === "workout" || target === "routine";
  const workouts = useStore((s) => s.workouts);
  const [query, setQuery] = useState(q ?? "");
  const [muscle, setMuscle] = useState<MuscleGroup | null>(MUSCLE_GROUPS.find((m) => m === first) ?? null);
  const [creating, setCreating] = useState(false);
  // Redraws the list when one is added, changed or removed.
  useStore((s) => s.customExercises);
  const [picked, setPicked] = useState<string[]>([]);

  const list = searchExercises(query, muscle);
  const timesDone = useMemo(() => {
    const counts = new Map<string, number>();
    for (const e of list) counts.set(e.id, exerciseHistory(workouts, e.id).length);
    return counts;
  }, [list, workouts]);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/train"));
  const choose = (exerciseId: string) => {
    useStore.getState().updatePlanDraft((p) => chooseExercise(p, line ?? "", exerciseId));
    close();
  };
  const add = () => {
    const store = useStore.getState();
    const save = () => {
      if (target === "workout") store.addExercises(picked);
      else store.addExercisesToDraft(picked);
      close();
    };
    const warning = injuryWarning(picked, store.injuries);
    if (!warning) return save();
    buzz("warning");
    showDialog({
      ...warning,
      buttons: [
        { label: "Choose others", tone: "primary" },
        { label: "Add anyway", onPress: save },
      ],
    });
  };

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton name="close" label="Close" onPress={close} size={24} color={colors.text} />
        <Text style={[font.heading, { flex: 1 }]}>{forPlan ? "Choose the exercise" : picking ? "Add exercises" : "Exercises"}</Text>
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
        // The number of columns can't change on a list that's already there.
        key={columns}
        numColumns={columns}
        data={list}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 120 }}
        ListHeaderComponent={
          <Pressable accessibilityRole="button" onPress={() => setCreating(true)} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
            <View style={s.plus}>
              <Icon name="add" size={26} color={colors.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={font.body}>{query.trim() && list.length === 0 ? `Create "${query.trim()}"` : "Create your own"}</Text>
              <Text style={font.small}>{list.length === 0 ? `Nothing matches "${query.trim()}"` : "For anything not in this list"}</Text>
            </View>
          </Pressable>
        }
        renderItem={({ item }) => {
          const on = picked.includes(item.id);
          const done = timesDone.get(item.id) ?? 0;
          return (
            <Pressable
              onPress={() =>
                forPlan ? choose(item.id) : picking ? setPicked(on ? picked.filter((p) => p !== item.id) : [...picked, item.id]) : router.push(`/exercise/${item.id}`)
              }
              style={({ pressed }) => [s.row, columns > 1 && { width: `${100 / columns}%` }, on && s.rowOn, pressed && { opacity: 0.7 }]}
            >
              <EquipmentBadge exerciseId={item.id} />
              <View style={{ flex: 1 }}>
                <Text style={font.body}>{item.name}</Text>
                <Text style={font.small}>
                  {MUSCLE_LABEL[item.muscleGroup]}
                  {isCustom(item.id) ? " · yours" : ""}
                  {done > 0 ? ` · done ${done}×` : ""}
                </Text>
              </View>
              <InjuryBadge exerciseId={item.id} inRow />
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

      {creating ? (
        <CustomExerciseForm
          name={list.length === 0 ? query.slice(0, MAX_EXERCISE_NAME) : ""}
          muscle={muscle}
          onClose={(id) => {
            setCreating(false);
            if (!id) return;
            setQuery("");
            setMuscle(null);
            // Made while adding to a workout, so it's what they want to add.
            if (forPlan) choose(id);
            else if (picking) setPicked([...picked, id]);
          }}
        />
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
  plus: { width: 52, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.border },
  rowOn: { backgroundColor: colors.accentSoft },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, padding: space.lg, backgroundColor: colors.bg },
}));
