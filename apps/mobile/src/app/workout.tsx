/** The workout in progress, full screen. Swipe down or tap the arrow to shrink it to a bar. */
import { useRouter } from "expo-router";
import { useEffect, useRef } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "../components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { closeKeypad, useKeypadOpen } from "../components/Keypad";
import { ScrollIntoViewContext, SetTable } from "../components/SetTable";
import { useKeypadScroll } from "../components/useKeypadScroll";
import { VoiceBar } from "../components/VoiceBar";
import { Button, Empty, Icon, IconButton } from "../components/ui";
import { exerciseById, MUSCLE_LABEL } from "../lib/exercises";
import { formatClock, formatRest, formatVolume } from "../lib/format";
import { showDialog } from "../components/Dialog";
import { buzz, confirm, useNow } from "../lib/platform";
import { previousSets, workoutSetCount, workoutVolume } from "../lib/stats";
import type { WorkoutExercise } from "../lib/types";
import { voiceAvailable } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../theme";

const REST_CHOICES = [0, 30, 60, 90, 120, 150, 180, 240, 300];

export default function WorkoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const active = useStore((s) => s.active);
  const unit = useStore((s) => s.profile.unit);
  const now = useNow();
  const keypad = useKeypadScroll(voiceAvailable ? 300 : 200);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (!active) {
    return (
      <View style={[s.page, { paddingTop: insets.top + space.xl }]}>
        <Empty
          icon="barbell-outline"
          title="No workout going"
          body="Start one from Home or Train."
          action={<Button label="Back" onPress={close} />}
        />
      </View>
    );
  }

  const finish = () => {
    const { active: current, finishWorkout } = useStore.getState();
    if (!current) return;
    const ticked = workoutSetCount(current);
    if (ticked === 0) {
      showDialog({
        title: "No sets ticked yet",
        message: "Tick the sets you've done to save them, or discard this workout.",
        buttons: [{ label: "Keep going" }, { label: "Discard", tone: "danger", onPress: discardNow }],
      });
      return;
    }
    const total = current.exercises.reduce((n, e) => n + e.sets.length, 0);
    const save = () => {
      closeKeypad();
      const id = finishWorkout();
      if (id) {
        buzz("success");
        router.replace(`/history/${id}?summary=1`);
      }
    };
    if (ticked < total) {
      confirm(
        "Finish workout?",
        `${total - ticked} unticked set${total - ticked > 1 ? "s" : ""} will be left out.`,
        "Finish",
        save,
        { tone: "primary", cancelLabel: "Keep going" },
      );
    } else save();
  };

  function discardNow() {
    closeKeypad();
    useStore.getState().discardWorkout();
    close();
  }
  const discard = () =>
    confirm("Discard workout?", "Nothing from this workout will be saved. This can't be undone.", "Discard", discardNow, {
      cancelLabel: "Keep going",
    });

  return (
    <View style={s.page}>
      <View style={[s.top, { paddingTop: insets.top + space.sm }]}>
        <IconButton name="chevron-down" label="Shrink workout" onPress={close} size={26} color={colors.text} />
        <View style={{ flex: 1 }}>
          <Text style={s.kicker}>WORKOUT</Text>
          <TextInput
            value={active.name}
            onChangeText={(name) => useStore.getState().updateActive({ name })}
            style={s.name}
            maxLength={60}
            selectTextOnFocus
          />
        </View>
        <IconButton name="trash-outline" label="Discard workout" onPress={discard} color={colors.danger} size={21} />
        <Button label="Finish" variant="success" small onPress={finish} style={{ paddingHorizontal: space.lg }} />
      </View>

      <View style={s.stats}>
        <Metric label="Duration" value={formatClock((now - new Date(active.startedAt).getTime()) / 1000)} accent />
        <Metric label="Volume" value={formatVolume(workoutVolume(active), unit)} />
        <Metric label="Sets" value={String(workoutSetCount(active))} />
      </View>

      <ScrollView
        ref={keypad.ref}
        onScroll={keypad.onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ padding: space.lg, paddingBottom: keypad.paddingBottom }}
        keyboardShouldPersistTaps="handled"
      >
        <ScrollIntoViewContext.Provider value={keypad.scrollIntoView}>
          {active.exercises.length === 0 ? (
            <Empty
              icon="add-circle-outline"
              title="Add your first exercise"
              body="Pick exercises, then tick each set as you finish it."
            />
          ) : (
            active.exercises.map((e, i) => (
              <ExerciseBlock key={e.id} exercise={e} first={i === 0} last={i === active.exercises.length - 1} />
            ))
          )}

          <Button
            label="Add exercise"
            icon="add"
            variant="primary"
            onPress={() => {
              closeKeypad();
              router.push("/exercises?for=workout");
            }}
          />
          <Button label="Discard workout" icon="trash-outline" variant="danger" onPress={discard} style={{ marginTop: space.md }} />
        </ScrollIntoViewContext.Provider>
      </ScrollView>

      <BottomBar bottom={insets.bottom} />
    </View>
  );
}

function Metric({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={font.tiny}>{label}</Text>
      <Text style={[s.metric, accent && { color: colors.accent }]}>{value}</Text>
    </View>
  );
}

function ExerciseBlock({ exercise, first, last }: { exercise: WorkoutExercise; first: boolean; last: boolean }) {
  const router = useRouter();
  const unit = useStore((s) => s.profile.unit);
  const workouts = useStore((s) => s.workouts);
  const store = useStore.getState;
  const info = exerciseById(exercise.exerciseId);
  const previous = previousSets(workouts, exercise.exerciseId);

  const nextRest = () => {
    const i = REST_CHOICES.indexOf(exercise.restSeconds);
    store().updateExercise(exercise.id, { restSeconds: REST_CHOICES[(i + 1) % REST_CHOICES.length]! });
  };

  return (
    <View style={s.block}>
      <View style={s.blockHead}>
        <Pressable style={s.exTitle} onPress={() => router.push(`/exercise/${exercise.exerciseId}`)}>
          <View style={[s.exBadge, { backgroundColor: (muscleColors[info.muscleGroup] ?? colors.accent) + "26" }]}>
            <Text style={[s.exBadgeText, { color: muscleColors[info.muscleGroup] ?? colors.accent }]}>{info.name.charAt(0)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.exName} numberOfLines={1}>
              {info.name}
            </Text>
            <Text style={s.exMuscle}>{MUSCLE_LABEL[info.muscleGroup] ?? info.muscleGroup}</Text>
          </View>
        </Pressable>
        {!first ? <IconButton name="arrow-up" label="Move up" onPress={() => store().moveExercise(exercise.id, -1)} /> : null}
        {!last ? <IconButton name="arrow-down" label="Move down" onPress={() => store().moveExercise(exercise.id, 1)} /> : null}
        <IconButton
          name="trash-outline"
          label={`Remove ${info.name}`}
          color={colors.danger}
          onPress={() =>
            confirm("Remove exercise?", `${info.name} and its sets will be removed.`, "Remove", () =>
              store().removeExercise(exercise.id),
            )
          }
        />
      </View>

      <TextInput
        value={exercise.notes}
        onChangeText={(notes) => store().updateExercise(exercise.id, { notes })}
        placeholder="Add notes"
        placeholderTextColor={colors.textFaint}
        style={s.notes}
        multiline
      />

      <Pressable onPress={nextRest} style={s.restChip} accessibilityLabel="Change rest time">
        <Icon name="timer-outline" size={15} color={colors.accent} />
        <Text style={s.restText}>Rest {formatRest(exercise.restSeconds)}</Text>
      </Pressable>

      <SetTable
        tableId={exercise.id}
        exerciseId={exercise.exerciseId}
        rows={exercise.sets}
        unit={unit}
        previous={previous}
        onChange={(i, patch) => {
          const set = exercise.sets[i];
          if (set) store().updateSet(exercise.id, set.id, patch);
        }}
        onToggle={(i) => {
          const set = exercise.sets[i];
          if (!set) return;
          const ok = store().toggleSetDone(exercise.id, set.id);
          buzz(ok ? "tap" : "warning");
        }}
        onRemove={(i) => {
          const set = exercise.sets[i];
          if (set) store().removeSet(exercise.id, set.id);
        }}
      />

      <Button label="Add set" icon="add" small onPress={() => store().addSet(exercise.id)} style={{ marginTop: space.md }} />
    </View>
  );
}

/**
 * The rest timer with the mic under it. The keypad takes this spot while it's
 * open. The bar is only hidden then, so the timer and a recording keep running.
 */
function BottomBar({ bottom }: { bottom: number }) {
  const keypadOpen = useKeypadOpen();
  return (
    <View style={[s.bottomBar, keypadOpen && { display: "none" }]} pointerEvents="box-none">
      <RestBar bottom={voiceAvailable ? 0 : bottom} />
      {voiceAvailable ? (
        <View style={[s.voice, { paddingBottom: bottom + space.md }]}>
          <VoiceBar />
        </View>
      ) : null}
    </View>
  );
}

/** Counts down the rest between sets. Buzzes when it's time for the next set. */
function RestBar({ bottom }: { bottom: number }) {
  const rest = useStore((s) => s.rest);
  const now = useNow(250);
  const buzzed = useRef<number | null>(null);
  const left = rest ? Math.ceil((rest.endsAt - now) / 1000) : 0;

  useEffect(() => {
    if (rest && left <= 0 && buzzed.current !== rest.endsAt) {
      buzzed.current = rest.endsAt;
      buzz("success");
      useStore.getState().stopRest();
    }
  }, [rest, left]);

  if (!rest || left <= 0) return null;
  const progress = Math.min(1, Math.max(0, left / rest.totalSeconds));
  const { adjustRest, stopRest } = useStore.getState();

  return (
    <View style={[s.rest, { paddingBottom: bottom + space.md }]}>
      <View style={s.restTrack}>
        <View style={[s.restFill, { width: `${progress * 100}%` }]} />
      </View>
      <View style={s.restRow}>
        <Button label="−15" small onPress={() => adjustRest(-15)} />
        <View style={{ alignItems: "center" }}>
          <Text style={font.tiny}>Rest</Text>
          <Text style={s.restClock}>{formatClock(left)}</Text>
        </View>
        <Button label="+15" small onPress={() => adjustRest(15)} />
        <Button label="Skip" small variant="primary" onPress={stopRest} />
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  kicker: { fontSize: 10, fontWeight: "700", color: colors.textFaint, letterSpacing: 1 },
  name: { color: colors.text, fontSize: 19, fontWeight: "800", paddingVertical: 0, letterSpacing: -0.3 },
  stats: {
    flexDirection: "row",
    marginHorizontal: space.lg,
    marginBottom: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.card,
  },
  metric: { fontSize: 19, fontWeight: "800", color: colors.text, fontVariant: ["tabular-nums"], marginTop: 2 },
  block: { marginBottom: space.lg, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md },
  blockHead: { flexDirection: "row", alignItems: "center", gap: 2 },
  exTitle: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.md },
  exBadge: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center" },
  exBadgeText: { fontSize: 16, fontWeight: "800" },
  exName: { color: colors.text, fontSize: 16, fontWeight: "700" },
  exMuscle: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  notes: { color: colors.text, fontSize: 14, paddingVertical: 6, marginTop: space.sm },
  restChip: { flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "flex-start", marginBottom: space.sm },
  restText: { color: colors.accent, fontSize: 13, fontWeight: "600" },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0 },
  voice: { backgroundColor: colors.bg, paddingHorizontal: space.lg, paddingTop: space.md },
  rest: {
    backgroundColor: colors.cardRaised,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.md,
    gap: space.md,
  },
  restTrack: { height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: "hidden" },
  restFill: { height: 4, backgroundColor: colors.accent },
  restRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  restClock: { color: colors.text, fontSize: 26, fontWeight: "800", fontVariant: ["tabular-nums"] },
}));
