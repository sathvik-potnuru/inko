/**
 * The workout in progress, one exercise at a time. Swipe up for the exercise
 * before, down for the next one or to add one. The arrow shrinks it to a bar.
 */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Text, TextInput } from "../components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { closeKeypad, useKeypadOpen } from "../components/Keypad";
import { ScrollIntoViewContext, SetRows } from "../components/SetRows";
import { SwipePages } from "../components/SwipePages";
import { useKeypadScroll } from "../components/useKeypadScroll";
import { EquipmentBadge, ExerciseDemo } from "../components/ExerciseDemo";
import { ExerciseTrend } from "../components/ExerciseTrend";
import { MIN_SCENE, WorkoutScene } from "../components/WorkoutScene";
import { VoiceBar } from "../components/VoiceBar";
import { Button, Empty, Icon, IconButton } from "../components/ui";
import { EQUIPMENT_LABEL, equipmentOf } from "../lib/equipment";
import { exerciseById, exerciseKind, MUSCLE_LABEL } from "../lib/exercises";
import { formatClock, formatNumber, formatRest, formatVolume, toDisplayWeight } from "../lib/format";
import { showDialog } from "../components/Dialog";
import { useLayout } from "../lib/layout";
import { MOVES } from "../lib/moves";
import { buzz, confirm, useNow } from "../lib/platform";
import { workoutGoals } from "../lib/goals";
import { areaList, injuriesHit } from "../lib/injuries";
import { previousSets, suggestExercises, workoutSetCount, workoutVolume } from "../lib/stats";
import type { Unit, Workout, WorkoutExercise } from "../lib/types";
import { voiceAvailable } from "../lib/voiceApi";
import { pageAfterSet, unfinishedFrom } from "../lib/workoutPage";
import { useStore } from "../store";
import { colors, font, MAX_PAGE, radius, space, themedStyles } from "../theme";

const REST_CHOICES = [0, 30, 60, 90, 120, 150, 180, 240, 300];

const FIRST_EXAMPLE = "Lat pulldown 40 kilo, 10 reps";

/** Shows people how to say a set, using the exercise they're on. */
function exampleToSay(exercise: WorkoutExercise, workouts: Workout[], unit: Unit): string | undefined {
  const kind = exerciseKind(exercise.exerciseId);
  const index = exercise.sets.findIndex((x) => !x.done);
  if (kind === "duration" || index < 0) return undefined; // Voice can't log time yet.
  const set = exercise.sets[index]!;
  const last = previousSets(workouts, exercise.exerciseId)[index];
  const reps = `${set.reps ?? set.goal?.reps ?? last?.reps ?? 10} reps`;
  const name = exerciseById(exercise.exerciseId).name;
  if (kind === "reps") return `${name} ${reps}`;
  const kg = set.weightKg ?? set.goal?.weightKg ?? last?.weightKg;
  const weight = kg ? formatNumber(toDisplayWeight(kg, unit)) : unit === "kg" ? "20" : "45";
  return `${name} ${weight} ${unit === "kg" ? "kilo" : "pounds"}, ${reps}`;
}

/** The page after the last exercise. */
const ADD = "add";

/**
 * Which page is shown: an exercise's id, or ADD. It starts on the first
 * unfinished exercise, or the last one if all are done. When an exercise is
 * finished it moves on to the next one not started, and stays if there is none. It
 * jumps to one that was just added or logged by voice.
 */
function usePage(workout: Workout | null) {
  const [page, setPage] = useState<string | null>(null);
  const before = useRef<Map<string, { done: number; all: number }> | null>(null);
  /** Exercises that were added, or got more sets, since this screen opened. */
  const extra = useRef(new Set<string>());
  const list = workout?.exercises ?? [];

  useEffect(() => {
    const counts = new Map(list.map((e) => [e.id, { done: e.sets.filter((x) => x.done).length, all: e.sets.length }]));
    const old = before.current;
    before.current = counts;
    if (!old) return;
    for (const e of list) if (e.sets.length > (old.get(e.id)?.all ?? 0)) extra.current.add(e.id);
    const logged = list.findIndex((e) => counts.get(e.id)!.done > (old.get(e.id)?.done ?? 0));
    const added = list.find((e) => !old.has(e.id));
    if (logged >= 0) setPage(pageAfterSet(list, logged, extra.current.has(list[logged]!.id)));
    else if (added) setPage(added.id);
  }, [workout]);

  const shown = page === ADD || list.some((e) => e.id === page) ? page! : (unfinishedFrom(list) ?? list.at(-1)?.id ?? ADD);
  return { page: shown, setPage };
}

export default function WorkoutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const active = useStore((s) => s.active);
  const unit = useStore((s) => s.profile.unit);
  const now = useNow();
  const { page, setPage } = usePage(active);
  const keypad = useKeypadScroll(space.xl);
  const keypadOpen = useKeypadOpen();
  /** How tall the exercise's page is, without the keypad. */
  const [room, setRoom] = useState(0);
  const layout = useLayout();
  /** On a laptop the sets are on the left, and everything else is beside them. */
  const split = layout === "wide";
  const turn = useRef<{ up?: () => void; down?: () => void }>({});
  useEffect(() => {
    if (!split) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.("input, textarea")) return;
      const go = e.key === "ArrowUp" ? turn.current.up : e.key === "ArrowDown" ? turn.current.down : undefined;
      if (!go) return;
      e.preventDefault();
      go();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [split]);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/"));

  if (!active) {
    return (
      <View style={[s.page, { paddingTop: insets.top + space.xl }]}>
        <Empty icon="barbell-outline" title="No workout going" body="Start one from Home or Train." action={<Button label="Back" onPress={close} />} />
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
      confirm("Finish workout?", `${total - ticked} unfinished set${total - ticked > 1 ? "s" : ""} will be left out.`, "Finish", save, {
        tone: "primary",
        cancelLabel: "Keep going",
      });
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

  const { exercises } = active;
  const index = page === ADD ? exercises.length : exercises.findIndex((e) => e.id === page);
  const current = exercises[index] ?? null;
  const above = exercises[index - 1];
  const below = exercises[index + 1];
  const go = (id: string) => {
    closeKeypad();
    setPage(id);
  };
  const goUp = above ? () => go(above.id) : undefined;
  const goDown = page === ADD ? undefined : () => go(below?.id ?? ADD);
  turn.current = { up: goUp, down: goDown };
  /** The same as a swipe. After the last exercise it opens the page to add one, and has no name to say. */
  const goByVoice = (to: "next" | "previous") => {
    (to === "next" ? goDown : goUp)?.();
    const shown = to === "next" ? below : above;
    return shown ? exerciseById(shown.exerciseId).name : null;
  };

  return (
    <View style={[s.page, layout !== "app" && s.webPage, layout === "medium" && { maxWidth: 640 }]}>
      <View style={[s.top, { paddingTop: insets.top + space.sm }]}>
        <View style={s.topSide}>
          <IconButton
            name={layout === "app" ? "chevron-down" : "chevron-back"}
            label={layout === "app" ? "Shrink workout" : "Back, keep the workout going"}
            onPress={close}
            size={26}
            color={colors.text}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextInput
            value={active.name}
            onChangeText={(name) => useStore.getState().updateActive({ name })}
            accessibilityLabel="Workout name"
            style={s.name}
            maxLength={60}
            selectTextOnFocus
          />
          <Text style={s.clock}>{`${formatClock((now - new Date(active.startedAt).getTime()) / 1000)} · ${formatVolume(workoutVolume(active), unit)}`}</Text>
        </View>
        <View style={[s.topSide, { alignItems: "flex-end" }]}>
          <Button label="Finish" variant="primary" small onPress={finish} />
        </View>
      </View>

      {/* Voice keeps its place here in both arrangements, so resizing never turns it off. */}
      <View style={{ flex: 1, flexDirection: split ? "row" : "column" }}>
        <View style={{ flex: 1 }}>
          {split ? null : <PageLink icon="chevron-up" exercise={above} onPress={goUp} />}
          <View style={{ flex: 1 }} onLayout={(e) => !keypadOpen && setRoom(e.nativeEvent.layout.height)}>
            <SwipePages
              pageKey={page}
              onSwipeUp={goUp}
              onSwipeDown={goDown}
              scrollRef={keypad.ref}
              onScroll={keypad.onScroll}
              paddingBottom={keypad.paddingBottom}
              enabled={!keypadOpen && !split}
            >
              <ScrollIntoViewContext.Provider value={keypad.scrollIntoView}>
                {current ? (
                  <ExercisePage
                    key={current.id}
                    exercise={current}
                    index={index}
                    total={exercises.length}
                    split={split}
                    room={room}
                    sets={{ done: workoutSetCount(active), all: exercises.reduce((n, e) => n + e.sets.length, 0) }}
                  />
                ) : (
                  <AddPage workout={active} onFinish={finish} onDiscard={discard} />
                )}
              </ScrollIntoViewContext.Provider>
            </SwipePages>
          </View>
        </View>

        <View style={[s.bottom, { paddingBottom: insets.bottom + space.md }, split ? s.side : keypadOpen && { display: "none" }]}>
          {split ? (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: space.lg, paddingBottom: space.lg }}>
              <ExerciseList exercises={exercises} page={page} onGo={go} />
              {current ? <ExerciseTrend exerciseId={current.exerciseId} /> : null}
            </ScrollView>
          ) : current ? (
            <PageLink icon="chevron-down" exercise={below} fallback="Add exercise" onPress={goDown} />
          ) : null}
          <Dock current={current} onGo={goByVoice} />
        </View>
      </View>
    </View>
  );
}

/** Every exercise in the workout, on a laptop. */
function ExerciseList({ exercises, page, onGo }: { exercises: WorkoutExercise[]; page: string; onGo: (id: string) => void }) {
  return (
    <View style={s.list}>
      {exercises.map((e) => {
        const done = e.sets.filter((x) => x.done).length;
        const all = done === e.sets.length && done > 0;
        return (
          <View key={e.id} style={[s.listRow, e.id === page && { backgroundColor: colors.cardRaised }]}>
            <EquipmentBadge exerciseId={e.exerciseId} size={40} />
            <Pressable accessibilityRole="button" aria-current={e.id === page ? "step" : undefined} onPress={() => onGo(e.id)} style={s.listMain}>
              <Text style={[font.body, { flex: 1, fontWeight: "600" }]} numberOfLines={1}>
                {exerciseById(e.exerciseId).name}
              </Text>
              <Text style={[font.small, font.number, all && { color: colors.success, fontWeight: "700" }]}>
                {done}/{e.sets.length}
              </Text>
            </Pressable>
          </View>
        );
      })}
      <Pressable accessibilityRole="button" onPress={() => onGo(ADD)} style={[s.listRow, page === ADD && { backgroundColor: colors.cardRaised }]}>
        <View style={s.listAdd}>
          <Icon name="add" size={22} color={colors.accent} />
        </View>
        <Text style={[font.body, { fontWeight: "600" }]}>Add exercise</Text>
      </Pressable>
    </View>
  );
}

/** The neighbour above or below. Does the same as the swipe. */
function PageLink({
  icon,
  exercise,
  fallback,
  onPress,
}: {
  icon: "chevron-up" | "chevron-down";
  exercise?: WorkoutExercise;
  fallback?: string;
  onPress?: () => void;
}) {
  if (!onPress) return <View style={{ height: space.md }} />;
  const done = exercise?.sets.filter((x) => x.done).length ?? 0;
  const count = !exercise
    ? ""
    : done
      ? ` · ${done} of ${exercise.sets.length} done`
      : ` · ${exercise.sets.length} ${exercise.sets.length === 1 ? "set" : "sets"}`;
  const text = exercise ? `${exerciseById(exercise.exerciseId).name}${count}` : (fallback ?? "");
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Go to ${text}`} onPress={onPress} style={({ pressed }) => [s.link, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={16} color={colors.textMuted} />
      <Text style={s.linkText} numberOfLines={1}>
        {text}
      </Text>
    </Pressable>
  );
}

/** About how tall a set that isn't the current one is, and the row under the sets. */
const LATER_SET = 68;
const UNDER_SETS = 60;

interface ExercisePageProps {
  exercise: WorkoutExercise;
  index: number;
  total: number;
  split: boolean;
  /** The height it has on screen. */
  room: number;
  /** Sets in the whole workout. */
  sets: { done: number; all: number };
}

function ExercisePage({ exercise, index, total, split, room, sets }: ExercisePageProps) {
  // The scene takes what the sets leave. On a small phone the sets after the
  // current one may go below the edge to keep it large, but never the current one.
  const [used, setUsed] = useState(0);
  const { height } = useWindowDimensions();
  const at = exercise.sets.findIndex((x) => !x.done);
  const later = at < 0 ? 0 : (exercise.sets.length - 1 - at) * LATER_SET + UNDER_SETS;
  const free = room - used - space.xxl;
  const scene = Math.round(Math.max(MIN_SCENE, Math.min(free, height * 0.42), Math.min(free + later, height * 0.27)));
  const [menuOpen, setMenuOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(exercise.notes !== "");
  const router = useRouter();
  const unit = useStore((s) => s.profile.unit);
  const workouts = useStore((s) => s.workouts);
  const injuries = useStore((s) => s.injuries);
  const store = useStore.getState;
  const info = exerciseById(exercise.exerciseId);
  const equipment = equipmentOf(exercise.exerciseId);
  const previous = previousSets(workouts, exercise.exerciseId);
  const hurts = injuriesHit(exercise.exerciseId, injuries);

  const remove = () => confirm("Remove exercise?", `${info.name} and its sets will be removed.`, "Remove", () => store().removeExercise(exercise.id));

  const nextRest = () => {
    const i = REST_CHOICES.indexOf(exercise.restSeconds);
    store().updateExercise(exercise.id, { restSeconds: REST_CHOICES[(i + 1) % REST_CHOICES.length]! });
  };

  return (
    <View style={s.body}>
      {split ? null : <WorkoutScene exerciseId={exercise.exerciseId} height={scene} ready={room > 0 && used > 0} sets={sets} />}
      <View style={s.sets} onLayout={(e) => setUsed(e.nativeEvent.layout.height)}>
        <View style={s.head}>
          {split && MOVES[exercise.exerciseId] ? (
            <View style={s.demo}>
              <ExerciseDemo exerciseId={exercise.exerciseId} width={190} />
            </View>
          ) : null}
          <Pressable
            style={{ flex: 1 }}
            accessibilityRole="button"
            accessibilityLabel={`${info.name}, see history`}
            onPress={() => router.push(`/exercise/${exercise.exerciseId}`)}
          >
            <Text style={s.exName} numberOfLines={2}>
              {info.name}
            </Text>
            <Text style={font.small}>{[MUSCLE_LABEL[info.muscleGroup], equipment && EQUIPMENT_LABEL[equipment]].filter(Boolean).join(" · ")}</Text>
          </Pressable>
          <IconButton name="ellipsis-horizontal" label={`Options for ${info.name}`} onPress={() => setMenuOpen(!menuOpen)} size={22} />
          <View style={[s.dots, split && { display: "none" }]} accessibilityLabel={`Exercise ${index + 1} of ${total}`}>
            {total <= 8 ? Array.from({ length: total }, (_, i) => <View key={i} style={[s.dot, i === index && s.dotOn]} />) : null}
            {total > 8 ? (
              <Text style={s.dotText}>
                {index + 1}/{total}
              </Text>
            ) : null}
          </View>
        </View>

        {hurts.length > 0 ? (
          <View style={s.careful}>
            <Icon name="warning-outline" size={16} color={colors.warmup} />
            <Text style={s.carefulText}>Careful, this can load your {areaList(hurts)}</Text>
          </View>
        ) : null}

        {menuOpen ? (
          <View style={s.menu}>
            {index > 0 ? <Button label="Move up" small onPress={() => store().moveExercise(exercise.id, -1)} /> : null}
            {index < total - 1 ? <Button label="Move down" small onPress={() => store().moveExercise(exercise.id, 1)} /> : null}
            <Button label="Remove" variant="danger" small onPress={remove} />
          </View>
        ) : null}

        <SetRows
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
          onGoal={(i, goal) => {
            const set = exercise.sets[i];
            if (set) store().setGoal(exercise.id, set.id, goal);
          }}
          onAdd={() => store().addSet(exercise.id)}
          footer={
            <View style={{ flexDirection: "row" }}>
              {noteOpen ? null : (
                <Pressable onPress={() => setNoteOpen(true)} style={s.small} accessibilityRole="button">
                  <Text style={s.smallText}>Note</Text>
                </Pressable>
              )}
              <Pressable onPress={nextRest} style={s.small} accessibilityRole="button" accessibilityLabel={`Rest ${formatRest(exercise.restSeconds)}. Change`}>
                <Text style={s.smallText}>Rest {formatRest(exercise.restSeconds)}</Text>
              </Pressable>
            </View>
          }
        />

        {noteOpen ? (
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
        ) : null}
      </View>
      {split ? null : <ExerciseTrend exerciseId={exercise.exerciseId} />}
    </View>
  );
}

/** After the last exercise: add another, or finish. */
function AddPage({ workout, onFinish, onDiscard }: { workout: Workout; onFinish: () => void; onDiscard: () => void }) {
  const router = useRouter();
  const workouts = useStore((s) => s.workouts);
  const injuries = useStore((s) => s.injuries);
  const unit = useStore((s) => s.profile.unit);
  const count = workout.exercises.length;
  const sets = workoutSetCount(workout);
  const goals = workoutGoals(workout);
  const ideas = suggestExercises(workout, workouts, (id) => injuriesHit(id, injuries).length > 0);

  const lastTime = (id: string) => {
    const set = previousSets(workouts, id).at(-1);
    if (!set) return "new";
    const kind = exerciseKind(id);
    if (kind === "duration") return `last ${set.seconds ?? 0}s`;
    return kind === "reps" ? `last ${set.reps ?? 0} reps` : `last ${formatNumber(toDisplayWeight(set.weightKg ?? 0, unit))} × ${set.reps ?? 0}`;
  };

  return (
    <View style={s.body}>
      <View>
        <Text style={s.exName}>{count === 0 ? "Add your first exercise" : "Add an exercise"}</Text>
        {count > 0 ? (
          <Text style={font.small}>
            {`${count} ${count === 1 ? "exercise" : "exercises"} · ${sets} ${sets === 1 ? "set" : "sets"} done${goals ? ` · ${goals.met} of ${goals.planned} goals reached` : ""}`}
          </Text>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/exercises?for=workout")}
        style={({ pressed }) => [s.search, pressed && { opacity: 0.7 }]}
      >
        <Icon name="search" size={18} color={colors.textMuted} />
        <Text style={{ color: colors.textMuted, fontSize: 16 }}>Search exercises</Text>
      </Pressable>

      {ideas.length > 0 ? (
        <View>
          <Text style={[font.small, { marginBottom: space.xs }]}>{count > 0 ? "Goes well with this workout" : "Suggested"}</Text>
          {ideas.map((e, i) => (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              accessibilityLabel={`Add ${e.name}`}
              onPress={() => {
                buzz("tap");
                useStore.getState().addExercises([e.id]);
              }}
              style={({ pressed }) => [s.idea, i > 0 && s.ideaLine, pressed && { opacity: 0.6 }]}
            >
              <EquipmentBadge exerciseId={e.id} />
              <View style={{ flex: 1 }}>
                <Text style={[font.body, { fontWeight: "600" }]}>{e.name}</Text>
                <Text style={font.small}>
                  {MUSCLE_LABEL[e.muscleGroup]} · {lastTime(e.id)}
                </Text>
              </View>
              <Icon name="add" size={24} color={colors.accent} />
            </Pressable>
          ))}
        </View>
      ) : null}

      <View style={{ gap: space.sm, marginTop: "auto", paddingTop: space.lg }}>
        {sets > 0 ? (
          <Pressable accessibilityRole="button" onPress={onFinish} style={({ pressed }) => [s.done, pressed && { opacity: 0.7 }]}>
            <Icon name="flag-outline" size={18} color={colors.success} />
            <Text style={s.doneText}>Done? Finish workout</Text>
          </Pressable>
        ) : null}
        <Button label="Discard workout" variant="ghost" onPress={onDiscard} />
      </View>
    </View>
  );
}

/** Rest timer on the left, voice on the right. */
function Dock({ current, onGo }: { current: WorkoutExercise | null; onGo: (to: "next" | "previous") => string | null }) {
  const workouts = useStore((s) => s.workouts);
  const unit = useStore((s) => s.profile.unit);
  const resting = useStore((s) => s.rest !== null);
  const router = useRouter();
  const { listen } = useLocalSearchParams<{ listen?: string }>();
  const [listenNow] = useState<"once" | "hands_free" | null>(
    listen === "once" || listen === "hands_free" ? listen : useStore.getState().handsFree ? "hands_free" : null,
  );
  // Cleared so reloading the page doesn't turn the mic on again.
  useEffect(() => {
    if (listen) router.setParams({ listen: undefined });
  }, [listen, router]);
  const timer = resting ? <RestTimer /> : undefined;
  if (!voiceAvailable) return timer ?? null;
  return <VoiceBar openExerciseId={current?.exerciseId ?? null} onGo={onGo} example={current ? exampleToSay(current, workouts, unit) : FIRST_EXAMPLE} listenNow={listenNow} resting={timer} />;
}

/** Counts down the rest between sets. Buzzes when it's time for the next set. Tap the time to skip. */
function RestTimer() {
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
    <View style={s.rest}>
      <Pressable accessibilityRole="button" accessibilityLabel="15 seconds less" onPress={() => adjustRest(-15)} style={s.restStep}>
        <Text style={s.restStepText}>−15</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Rest, ${left} seconds left. Skip`} onPress={stopRest} style={s.restMain}>
        <Text style={s.restClock}>{formatClock(left)}</Text>
        <View style={s.restTrack}>
          <View style={[s.restFill, { width: `${progress * 100}%` }]} />
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="15 seconds more" onPress={() => adjustRest(15)} style={s.restStep}>
        <Text style={s.restStepText}>+15</Text>
      </Pressable>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  webPage: { width: "100%", maxWidth: MAX_PAGE, alignSelf: "center" },
  side: { width: 420, gap: space.sm, paddingRight: space.xl, paddingTop: space.sm },
  list: { padding: space.sm, borderRadius: radius.lg, backgroundColor: colors.card },
  listRow: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.sm, borderRadius: radius.md },
  listMain: { flex: 1, minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.sm },
  listAdd: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  demo: { borderRadius: radius.lg, overflow: "hidden" },
  top: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.md, paddingBottom: space.xs },
  topSide: { width: 84, alignItems: "flex-start" },
  name: { color: colors.text, fontSize: 17, fontWeight: "700", textAlign: "center", paddingVertical: 0 },
  clock: { color: colors.textMuted, fontSize: 13, textAlign: "center", fontVariant: ["tabular-nums"] },
  link: { height: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: space.xl },
  linkText: { flexShrink: 1, color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  body: { flexGrow: 1, gap: space.lg, paddingHorizontal: space.lg, paddingTop: space.sm },
  sets: { gap: space.lg },
  head: { flexDirection: "row", alignItems: "flex-start", gap: space.md },
  exName: { color: colors.text, fontSize: 28, lineHeight: 36, fontWeight: "800", letterSpacing: -0.6 },
  dots: { alignItems: "center", gap: 5, paddingTop: 6, minWidth: 26 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.border },
  dotOn: { height: 16, backgroundColor: colors.accent },
  dotText: { color: colors.textMuted, fontSize: 12, fontVariant: ["tabular-nums"] },
  careful: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: -space.sm },
  carefulText: { flex: 1, color: colors.warmup, fontSize: 13, fontWeight: "600" },
  menu: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  small: { minHeight: 44, justifyContent: "center", paddingHorizontal: space.sm },
  smallText: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
  notes: { color: colors.text, fontSize: 15, padding: space.md, borderRadius: radius.md, backgroundColor: colors.card },
  search: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: colors.card,
  },
  idea: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: space.md },
  ideaLine: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  done: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
  },
  doneText: { color: colors.success, fontSize: 16, fontWeight: "700" },
  bottom: { paddingHorizontal: space.lg, backgroundColor: colors.bg },
  rest: { height: 60, flexDirection: "row", alignItems: "center", padding: 6, borderRadius: radius.pill, backgroundColor: colors.card },
  restStep: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  restStepText: { color: colors.text, fontSize: 14, fontWeight: "700" },
  restMain: { flex: 1, height: 48, alignItems: "center", justifyContent: "center", gap: 4 },
  restClock: { color: colors.success, fontSize: 18, lineHeight: 24, fontWeight: "800", fontVariant: ["tabular-nums"] },
  restTrack: { alignSelf: "stretch", height: 4, borderRadius: 2, backgroundColor: colors.border, overflow: "hidden" },
  restFill: { height: 4, borderRadius: 2, backgroundColor: colors.success },
}));
