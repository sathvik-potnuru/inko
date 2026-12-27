/** Create or edit a routine. "/routine/new" makes a new one. */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { ScrollView, View } from "react-native";
import { Text, TextInput } from "../../components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { closeKeypad } from "../../components/Keypad";
import { EquipmentBadge } from "../../components/ExerciseDemo";
import { ScrollIntoViewContext, SetRows } from "../../components/SetRows";
import { useKeypadScroll } from "../../components/useKeypadScroll";
import { Button, Empty, Icon, IconButton, usePageStyle } from "../../components/ui";
import { Cell, Grid } from "../../components/web/Grid";
import { useLayout } from "../../lib/layout";
import { exerciseById } from "../../lib/exercises";
import { formatRest } from "../../lib/format";
import { confirm, notify } from "../../lib/platform";
import type { RoutineExercise } from "../../lib/types";
import { useStore } from "../../store";
import { colors, font, radius, space, themedStyles } from "../../theme";

const REST_CHOICES = [0, 30, 60, 90, 120, 150, 180, 240, 300];

export default function RoutineEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const app = useLayout() === "app";
  const pageStyle = usePageStyle();
  const insets = useSafeAreaInsets();
  const draft = useStore((s) => s.routineDraft);
  const unit = useStore((s) => s.profile.unit);
  const saved = useStore((s) => s.routines.find((r) => r.id === id));
  const exists = !!saved;
  const { editRoutine, updateDraft, saveDraft, deleteRoutine } = useStore.getState();
  const keypad = useKeypadScroll(160);

  // Start a fresh draft when opening, unless the draft is already this routine
  // (coming back from the exercise picker).
  useEffect(() => {
    const current = useStore.getState().routineDraft;
    if (id === "new" ? !current || useStore.getState().routines.some((r) => r.id === current.id) : current?.id !== id) {
      editRoutine(id === "new" ? null : id);
    }
  }, [id, editRoutine]);

  const close = () => {
    closeKeypad();
    useStore.setState({ routineDraft: null });
    if (router.canGoBack()) router.back();
    else router.replace("/train");
  };

  if (!draft) return <View style={s.page} />;

  // A new routine always asks; an existing one asks only if something changed.
  const cancel = () => {
    closeKeypad();
    if (saved && JSON.stringify(saved) === JSON.stringify(draft)) return close();
    confirm(
      saved ? "Discard changes?" : "Discard this routine?",
      saved ? `Your changes to "${saved.name}" won't be saved.` : "This new routine hasn't been saved yet.",
      "Discard",
      close,
      { cancelLabel: "Keep editing" },
    );
  };

  const save = () => {
    closeKeypad();
    if (!draft.name.trim()) return notify("Name your routine", "For example Push day or Leg day.");
    if (saveDraft()) router.canGoBack() ? router.back() : router.replace("/train");
  };

  const editExercise = (reId: string, fn: (e: RoutineExercise) => RoutineExercise) =>
    updateDraft((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === reId ? fn(e) : e)) }));

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <Button label="Cancel" variant="ghost" small onPress={cancel} />
        <Text style={[font.heading, { flex: 1, textAlign: "center" }]}>{exists ? "Edit routine" : "New routine"}</Text>
        <Button label="Save" variant="primary" small onPress={save} />
      </View>

      <ScrollView
        ref={keypad.ref}
        onScroll={keypad.onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ padding: space.lg, paddingBottom: keypad.paddingBottom }}
        keyboardShouldPersistTaps="handled"
      >
        <ScrollIntoViewContext.Provider value={keypad.scrollIntoView}>
          <TextInput
            value={draft.name}
            onChangeText={(name) => updateDraft((d) => ({ ...d, name }))}
            placeholder="Routine name, like Push day"
            placeholderTextColor={colors.textFaint}
            style={s.title}
            maxLength={60}
          />
          <TextInput
            value={draft.notes}
            onChangeText={(notes) => updateDraft((d) => ({ ...d, notes }))}
            placeholder="Notes"
            placeholderTextColor={colors.textFaint}
            style={s.notes}
            multiline
          />

          {draft.exercises.length > 0 ? (
            <Text style={[font.small, { marginBottom: space.md }]}>These numbers are your goals. During a workout, Inko shows them next to what you did.</Text>
          ) : null}
          {draft.exercises.length === 0 ? (
            <Empty icon="list-outline" title="No exercises yet" body="Add exercises and plan their sets. The numbers become your goals when you start." />
          ) : (
            <Grid>
              {draft.exercises.map((e, i) => (
                <Cell key={e.id} wide={6}>
                  <View style={[s.block, !app && { flexGrow: 1, marginBottom: 0 }]}>
                    <View style={s.head}>
                      <EquipmentBadge exerciseId={e.exerciseId} size={42} />
                      <Text style={[s.exName, { marginLeft: space.sm }]}>{exerciseById(e.exerciseId).name}</Text>
                      {i > 0 ? (
                        <IconButton
                          name="arrow-up"
                          label="Move up"
                          onPress={() =>
                            updateDraft((d) => {
                              const list = [...d.exercises];
                              [list[i - 1], list[i]] = [list[i]!, list[i - 1]!];
                              return { ...d, exercises: list };
                            })
                          }
                        />
                      ) : null}
                      <IconButton
                        name="trash-outline"
                        label="Remove exercise"
                        color={colors.danger}
                        onPress={() => updateDraft((d) => ({ ...d, exercises: d.exercises.filter((x) => x.id !== e.id) }))}
                      />
                    </View>
                    <Text
                      style={s.rest}
                      onPress={() => {
                        const k = REST_CHOICES.indexOf(e.restSeconds);
                        editExercise(e.id, (x) => ({ ...x, restSeconds: REST_CHOICES[(k + 1) % REST_CHOICES.length]! }));
                      }}
                    >
                      <Icon name="timer-outline" size={14} color={colors.accent} /> Rest {formatRest(e.restSeconds)}
                    </Text>
                    <SetRows
                      tableId={e.id}
                      exerciseId={e.exerciseId}
                      rows={e.sets}
                      unit={unit}
                      onChange={(k, patch) => editExercise(e.id, (x) => ({ ...x, sets: x.sets.map((st, j) => (j === k ? { ...st, ...patch } : st)) }))}
                      onRemove={(k) => editExercise(e.id, (x) => ({ ...x, sets: x.sets.filter((_, j) => j !== k) }))}
                      onAdd={() =>
                        editExercise(e.id, (x) => {
                          const last = x.sets[x.sets.length - 1];
                          return {
                            ...x,
                            sets: [...x.sets, last ? { ...last, type: "normal" } : { type: "normal", weightKg: null, reps: null, seconds: null }],
                          };
                        })
                      }
                    />
                  </View>
                </Cell>
              ))}
            </Grid>
          )}

          <Button
            label="Add exercise"
            icon="add"
            variant="primary"
            style={!app && { marginTop: space.lg }}
            onPress={() => {
              closeKeypad();
              router.push("/exercises?for=routine");
            }}
          />
          {exists ? (
            <Button
              label="Delete routine"
              variant="danger"
              style={{ marginTop: space.md }}
              onPress={() =>
                confirm("Delete routine?", `"${draft.name}" will be deleted for good. Workouts you already did stay.`, "Delete", () => {
                  deleteRoutine(draft.id);
                  close();
                })
              }
            />
          ) : null}
        </ScrollIntoViewContext.Provider>
      </ScrollView>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm, paddingBottom: space.sm },
  title: { color: colors.text, fontSize: 24, fontWeight: "700", paddingVertical: space.sm },
  notes: { color: colors.text, fontSize: 15, paddingVertical: space.sm, marginBottom: space.md },
  block: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md, marginBottom: space.lg },
  head: { flexDirection: "row", alignItems: "center" },
  exName: { flex: 1, color: colors.text, fontSize: 19, fontWeight: "800" },
  rest: { color: colors.accent, fontSize: 13, fontWeight: "600", marginVertical: space.sm },
}));
