/** Make an exercise that isn't in Inko's list, or change one you made. Fills the screen it's opened from. */
import type { ExerciseKind, MuscleGroup } from "@inko/shared";
import { useEffect, useState } from "react";
import { BackHandler, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EQUIPMENT_LABEL, type Equipment } from "../lib/equipment";
import { customExercise, MAX_EXERCISE_NAME, MUSCLE_GROUPS, MUSCLE_LABEL, nameProblem } from "../lib/exercises";
import { confirm } from "../lib/platform";
import { useStore } from "../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../theme";
import { EquipmentPicture } from "./EquipmentIcon";
import { Text, TextInput } from "./Text";
import { Button, Chip, IconButton } from "./ui";

const KINDS: { kind: ExerciseKind; label: string }[] = [
  { kind: "weight_reps", label: "Weight and reps" },
  { kind: "reps", label: "Reps only" },
  { kind: "duration", label: "Time" },
];

export function CustomExerciseForm({ id, name: firstName = "", muscle: firstMuscle, onClose }: {
  /** The exercise to change. Leave out to make a new one. */
  id?: string;
  name?: string;
  muscle?: MuscleGroup | null;
  /** Called with the saved exercise's id, or null if nothing was saved. */
  onClose: (id: string | null) => void;
}) {
  const insets = useSafeAreaInsets();
  const old = id ? customExercise(id) : undefined;
  const [name, setName] = useState(old?.name ?? firstName.trim());
  const [muscle, setMuscle] = useState<MuscleGroup>(old?.muscleGroup ?? firstMuscle ?? "chest");
  const [equipment, setEquipment] = useState<Equipment>(old?.equipment ?? "dumbbell");
  const [kind, setKind] = useState<ExerciseKind>(old?.kind ?? "weight_reps");
  const [problem, setProblem] = useState<string | null>(null);
  // Sets already saved as kilos can't turn into seconds.
  const used = useStore((s) => [...s.workouts, ...s.routines, s.active, s.routineDraft].some((w) => w?.exercises.some((e) => e.exerciseId === id)));

  useEffect(() => {
    if (Platform.OS === "web") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => (onClose(null), true));
    return () => sub.remove();
  }, [onClose]);

  const save = () => {
    const wrong = nameProblem(name, id);
    if (wrong) return setProblem(wrong);
    onClose(useStore.getState().saveCustomExercise({ name, muscleGroup: muscle, equipment, kind }, id));
  };

  return (
    <View style={[s.page, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton name="close" label="Cancel" onPress={() => onClose(null)} size={24} color={colors.text} />
        <Text style={[font.heading, { flex: 1 }]}>{old ? "Edit exercise" : "New exercise"}</Text>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
        <View>
          <TextInput
            value={name}
            onChangeText={(text) => {
              setName(text);
              setProblem(null);
            }}
            maxLength={MAX_EXERCISE_NAME}
            autoFocus={!name}
            placeholder="Name, like Farmer's walk"
            placeholderTextColor={colors.textFaint}
            accessibilityLabel="Exercise name"
            style={[s.name, problem ? { borderColor: colors.danger } : null]}
          />
          {problem ? <Text style={[font.small, { color: colors.danger, marginTop: space.xs }]}>{problem}</Text> : null}
        </View>

        <View style={s.group}>
          <Text style={font.body}>Muscle</Text>
          <View style={s.chips}>
            {MUSCLE_GROUPS.map((m) => (
              <Chip key={m} label={MUSCLE_LABEL[m]} active={m === muscle} onPress={() => setMuscle(m)} color={muscleColors[m]} />
            ))}
          </View>
        </View>

        <View style={s.group}>
          <Text style={font.body}>Equipment</Text>
          <View style={s.tiles}>
            {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((e) => (
              <Pressable
                key={e}
                accessibilityRole="button"
                accessibilityLabel={EQUIPMENT_LABEL[e]}
                accessibilityState={{ selected: e === equipment }}
                onPress={() => setEquipment(e)}
                style={s.tile}
              >
                <View style={[s.ring, e === equipment && { borderColor: colors.accent }]}>
                  <EquipmentPicture equipment={e} muscle={muscle} size={56} />
                </View>
                <Text style={[s.tileText, e === equipment && { color: colors.text, fontWeight: "700" }]}>{EQUIPMENT_LABEL[e]}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={s.group}>
          <Text style={font.body}>What you count</Text>
          {used ? (
            <Text style={font.small}>{KINDS.find((k) => k.kind === kind)?.label}. This can't change once the exercise is in a workout or routine.</Text>
          ) : (
            <View style={s.chips}>
              {KINDS.map((k) => (
                <Chip key={k.kind} label={k.label} active={k.kind === kind} onPress={() => setKind(k.kind)} />
              ))}
            </View>
          )}
        </View>

        {old ? (
          <Button
            label="Remove from my exercises"
            variant="ghost"
            onPress={() =>
              confirm(`Remove ${old.name}?`, "It leaves your list. Past workouts and routines keep it.", "Remove", () => {
                useStore.getState().removeCustomExercise(old.id);
                onClose(null);
              })
            }
          />
        ) : null}
      </ScrollView>

      <View style={[s.footer, { paddingBottom: insets.bottom + space.md }]}>
        <Button label={old ? "Save" : "Create exercise"} variant="primary" onPress={save} />
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, backgroundColor: colors.bg },
  top: { width: "100%", maxWidth: 560, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, marginBottom: space.sm },
  body: { width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.xl },
  name: {
    color: colors.text,
    fontSize: 18,
    paddingVertical: 14,
    paddingHorizontal: space.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.card,
  },
  group: { gap: space.md },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tiles: { flexDirection: "row", flexWrap: "wrap", rowGap: space.md },
  tile: { width: "25%", alignItems: "center", gap: space.xs },
  ring: { padding: 3, borderRadius: 20, borderWidth: 2, borderColor: "transparent" },
  tileText: { fontSize: 12, color: colors.textMuted, textAlign: "center" },
  footer: { width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: space.lg, paddingTop: space.md },
}));
