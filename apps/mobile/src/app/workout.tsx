/** The workout in progress, full screen. Swipe down or tap the arrow to shrink it to a bar. */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, View } from "react-native";
import { Text, TextInput } from "../components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { closeKeypad, useKeypadOpen } from "../components/Keypad";
import { ScrollIntoViewContext, SetTiles } from "../components/SetTiles";
import { useKeypadScroll } from "../components/useKeypadScroll";
import { VoiceBar } from "../components/VoiceBar";
import { Button, Empty, Icon, IconButton } from "../components/ui";
import { exerciseById, exerciseKind, MUSCLE_LABEL } from "../lib/exercises";
import { formatClock, formatNumber, formatRest, formatVolume, toDisplayWeight } from "../lib/format";
import { showDialog } from "../components/Dialog";
import { buzz, confirm, useNow } from "../lib/platform";
import { previousSets, workoutSetCount, workoutVolume } from "../lib/stats";
import type { Unit, Workout, WorkoutExercise } from "../lib/types";
import { voiceAvailable } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../theme";

const REST_CHOICES = [0, 30, 60, 90, 120, 150, 180, 240, 300];

const FIRST_EXAMPLE = "Lat pulldown 40 kilo, 10 reps";

/** Shows people how to say a set, using the exercise they're on. */
function exampleToSay(exercise: WorkoutExercise, workouts: Workout[], unit: Unit): string | undefined {
  const kind = exerciseKind(exercise.exerciseId);
  const index = exercise.sets.findIndex((x) => !x.done);
  if (kind === "duration" || index < 0) return undefined; // Voice can't log time yet.
  const set = exercise.sets[index]!;
  const last = previousSets(workouts, exercise.exerciseId)[index];
  const reps = `${set.reps ?? last?.reps ?? 10} reps`;
  const name = exerciseById(exercise.exerciseId).name;
  if (kind === "reps") return `${name} ${reps}`;
  const kg = set.weightKg ?? last?.weightKg;
  const weight = kg ? formatNumber(toDisplayWeight(kg, unit)) : unit === "kg" ? "20" : "45";
  return `${name} ${weight} ${unit === "kg" ? "kilo" : "pounds"}, ${reps}`;
}

/**
 * Which exercise is open. It's the first unfinished one until the person taps
 * another, or logs a set for another by voice.
 */
function useOpenExercise(workout: Workout | null) {
  const [chosen, setChosen] = useState<string | null>(null);
  const before = useRef<Map<string, number> | null>(null);

  useEffect(() => {
    const counts = new Map(workout?.exercises.map((e) => [e.id, e.sets.filter((x) => x.done).length]));
    const old = before.current;
    before.current = counts;
    const logged = old && workout?.exercises.find((e) => counts.get(e.id)! > (old.get(e.id) ?? 0));
    if (logged) setChosen(counts.get(logged.id) === logged.sets.length ? null : logged.id);
  }, [workout]);

  const open = workout?.exercises.find((e) => e.id === chosen) ?? workout?.exercises.find((e) => e.sets.some((x) => !x.done)) ?? null;
  return { open, choose: setChosen };
}

export default function WorkoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const active = useStore((s) => s.active);
  const unit = useStore((s) => s.profile.unit);
  const now = useNow();
  const { open, choose } = useOpenExercise(active);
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
        title: "No sets done yet",
        message: "Mark the sets you've done to save them, or discard this workout.",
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
        `${total - ticked} unfinished set${total - ticked > 1 ? "s" : ""} will be left out.`,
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

  const doneSets = workoutSetCount(active);
  const allSets = active.exercises.reduce((n, e) => n + e.sets.length, 0);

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

      <View style={s.progress}>
        <View style={s.segments}>
          {active.exercises.map((e) => (
            <View key={e.id} style={[s.segment, { flex: Math.max(1, e.sets.length) }]}>
              <View style={[s.segmentFill, { width: `${e.sets.length ? (e.sets.filter((x) => x.done).length / e.sets.length) * 100 : 0}%` }]} />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Text style={s.clock}>{formatClock((now - new Date(active.startedAt).getTime()) / 1000)}</Text>
          <Text style={s.progressText}>{`${doneSets} of ${allSets} sets · ${formatVolume(workoutVolume(active), unit)}`}</Text>
        </View>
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
              body="Pick exercises, then mark each set as you finish it."
            />
          ) : (
            active.exercises.map((e, i) => (
              <ExerciseBlock
                key={e.id}
                exercise={e}
                first={i === 0}
                last={i === active.exercises.length - 1}
                open={e.id === open?.id}
                onOpen={() => {
                  closeKeypad();
                  choose(e.id);
                }}
              />
            ))
          )}

          <Button
            label="Add exercise"
            icon="add"
            variant="outline"
            onPress={() => {
              closeKeypad();
              router.push("/exercises?for=workout");
            }}
          />
          <Button label="Discard workout" icon="trash-outline" variant="danger" onPress={discard} style={{ marginTop: space.md }} />
        </ScrollIntoViewContext.Provider>
      </ScrollView>

      <BottomBar bottom={insets.bottom} current={open} />
    </View>
  );
}

function ExerciseBlock({
  exercise,
  first,
  last,
  open,
  onOpen,
}: {
  exercise: WorkoutExercise;
  first: boolean;
  last: boolean;
  open: boolean;
  onOpen: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const router = useRouter();
  const unit = useStore((s) => s.profile.unit);
  const workouts = useStore((s) => s.workouts);
  const store = useStore.getState;
  const info = exerciseById(exercise.exerciseId);
  const previous = previousSets(workouts, exercise.exerciseId);
  const done = exercise.sets.filter((x) => x.done).length;

  const remove = () =>
    confirm("Remove exercise?", `${info.name} and its sets will be removed.`, "Remove", () => store().removeExercise(exercise.id));

  const nextRest = () => {
    const i = REST_CHOICES.indexOf(exercise.restSeconds);
    store().updateExercise(exercise.id, { restSeconds: REST_CHOICES[(i + 1) % REST_CHOICES.length]! });
  };

  const muscle = muscleColors[info.muscleGroup] ?? colors.accent;

  if (!open) {
    const complete = exercise.sets.length > 0 && done === exercise.sets.length;
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${info.name}`} onPress={onOpen} style={s.closed}>
        <View style={[s.muscleBar, { backgroundColor: muscle }]} />
        <Text style={[s.closedName, complete && { color: colors.textMuted }]} numberOfLines={1}>
          {info.name}
        </Text>
        {complete ? (
          <Icon name="checkmark-circle" size={20} color={colors.accent} />
        ) : (
          <Text style={s.closedCount}>
            {done}/{exercise.sets.length}
          </Text>
        )}
      </Pressable>
    );
  }

  return (
    <View style={s.block}>
      <View style={s.blockHead}>
        <View style={[s.muscleBar, { backgroundColor: muscle }]} />
        <Pressable style={{ flex: 1 }} accessibilityRole="button" onPress={() => router.push(`/exercise/${exercise.exerciseId}`)}>
          <Text style={s.exName} numberOfLines={2}>
            {info.name}
          </Text>
          <Text style={s.exMuscle}>{MUSCLE_LABEL[info.muscleGroup] ?? info.muscleGroup}</Text>
        </Pressable>
        <Pressable onPress={nextRest} style={s.restChip} hitSlop={6} accessibilityRole="button" accessibilityLabel="Change rest time">
          <Icon name="timer-outline" size={15} color={colors.accent} />
          <Text style={s.restText}>{formatRest(exercise.restSeconds)}</Text>
        </Pressable>
        <IconButton name="options-outline" label={`Options for ${info.name}`} onPress={() => setMenuOpen(!menuOpen)} />
      </View>

      {menuOpen ? (
        <View style={s.exMenu}>
          {!first ? <Button label="Up" icon="arrow-up" small onPress={() => store().moveExercise(exercise.id, -1)} /> : null}
          {!last ? <Button label="Down" icon="arrow-down" small onPress={() => store().moveExercise(exercise.id, 1)} /> : null}
          <Button label="Remove" icon="trash-outline" variant="danger" small onPress={remove} />
        </View>
      ) : null}

      <SetTiles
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
          const ok = !!set && store().toggleSetDone(exercise.id, set.id);
          buzz(ok ? "tap" : "warning");
          return ok;
        }}
        onRemove={(i) => {
          const set = exercise.sets[i];
          if (set) store().removeSet(exercise.id, set.id);
        }}
        onAdd={() => store().addSet(exercise.id)}
      />

      <TextInput
        value={exercise.notes}
        onChangeText={(notes) => store().updateExercise(exercise.id, { notes })}
        placeholder="Write a note"
        placeholderTextColor={colors.textFaint}
        style={s.notes}
        multiline
        // Browsers make this box two lines tall even when it's empty.
        rows={Platform.OS === "web" ? (/\n|.{40}/.test(exercise.notes) ? 2 : 1) : undefined}
      />
    </View>
  );
}

/**
 * The rest timer with the mic under it. The keypad takes this spot while it's
 * open. The bar is only hidden then, so the timer and a recording keep running.
 */
function BottomBar({ bottom, current }: { bottom: number; current: WorkoutExercise | null }) {
  const keypadOpen = useKeypadOpen();
  const workouts = useStore((s) => s.workouts);
  const unit = useStore((s) => s.profile.unit);
  const router = useRouter();
  const { listen } = useLocalSearchParams<{ listen?: string }>();
  const [listenNow] = useState(listen === "1");
  // Cleared so reloading the page doesn't turn the mic on again.
  useEffect(() => {
    if (listen) router.setParams({ listen: undefined });
  }, [listen, router]);
  return (
    <View style={[s.bottomBar, keypadOpen && { display: "none" }]} pointerEvents="box-none">
      <RestBar bottom={voiceAvailable ? 0 : bottom} />
      {voiceAvailable ? (
        <View style={[s.voice, { paddingBottom: bottom + space.md }]}>
          <VoiceBar example={current ? exampleToSay(current, workouts, unit) : FIRST_EXAMPLE} listenNow={listenNow} />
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
    <View style={[s.restWrap, { paddingBottom: bottom }]}>
      <View style={s.rest}>
        <View style={[s.restFill, { width: `${progress * 100}%` }]} />
        <Text style={s.restClock}>{formatClock(left)}</Text>
        <Text style={[font.small, { flex: 1 }]}>rest</Text>
        <Button label="−15" variant="ghost" small onPress={() => adjustRest(-15)} style={s.restButton} />
        <Button label="+15" variant="ghost" small onPress={() => adjustRest(15)} style={s.restButton} />
        <Button label="Skip" variant="ghost" small onPress={stopRest} style={s.restButton} />
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  kicker: { fontSize: 10, fontWeight: "700", color: colors.textFaint, letterSpacing: 1 },
  name: { color: colors.text, fontSize: 19, fontWeight: "800", paddingVertical: 0 },
  progress: { paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.sm },
  segments: { flexDirection: "row", gap: 4 },
  segment: { height: 6, borderRadius: 3, backgroundColor: colors.cardRaised, overflow: "hidden" },
  segmentFill: { height: 6, borderRadius: 3, backgroundColor: colors.accent },
  progressText: { color: colors.textMuted, fontSize: 14, fontVariant: ["tabular-nums"] },
  /** Fixed width, because Baloo's digits differ in width and would push the text after them. */
  clock: { minWidth: 40, color: colors.text, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  muscleBar: { width: 4, alignSelf: "stretch", borderRadius: 2 },
  closed: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: 52,
    paddingVertical: space.md,
    paddingHorizontal: space.md,
    marginBottom: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.card,
  },
  closedName: { flex: 1, color: colors.text, fontSize: 15, fontWeight: "600" },
  closedCount: { color: colors.textMuted, fontSize: 14, fontWeight: "600", fontVariant: ["tabular-nums"] },
  block: { marginBottom: space.sm, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, gap: space.lg },
  blockHead: { flexDirection: "row", alignItems: "center", gap: space.md },
  exName: { color: colors.text, fontSize: 22, fontWeight: "800" },
  exMuscle: { color: colors.textMuted, fontSize: 13, marginTop: 1 },
  exMenu: { flexDirection: "row", gap: space.sm },
  notes: { color: colors.text, fontSize: 14, paddingVertical: 4 },
  restChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.accentSoft,
  },
  restText: { color: colors.accent, fontSize: 13, fontWeight: "600" },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.bg },
  voice: { paddingHorizontal: space.lg, paddingTop: space.sm },
  restWrap: { paddingHorizontal: space.lg, paddingTop: space.sm },
  /** Empties from right to left as the rest runs out. */
  rest: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 48,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    overflow: "hidden",
  },
  restFill: { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: colors.accentSoft },
  restClock: { minWidth: 48, color: colors.text, fontSize: 20, fontWeight: "800", fontVariant: ["tabular-nums"] },
  restButton: { paddingHorizontal: space.sm },
}));
