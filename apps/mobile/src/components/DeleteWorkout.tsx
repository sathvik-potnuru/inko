/**
 * Deleting a workout: hold to take the plates off the bar. Letting go early puts them
 * back, so it can't happen with one stray tap. It says what goes before anything does.
 */
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Svg from "react-native-svg";
import { formatVolume } from "../lib/format";
import { buzz } from "../lib/platform";
import { workoutPRs, workoutSetCount, workoutVolume } from "../lib/stats";
import type { Workout } from "../lib/types";
import { useStore } from "../store";
import { colors, font, radius, scene, space, themedStyles } from "../theme";
import { Barbell } from "./RecapPlayer";
import { Text } from "./Text";
import { Button, Icon } from "./ui";

const HOLD_MS = 1400;
/** Plates go back on quicker than they come off. */
const BACK_MS = 350;

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function DeleteWorkout({ workout, onDeleted }: { workout: Workout; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={({ pressed }) => [s.quiet, pressed && { opacity: 0.6 }]}>
        <Icon name="trash-outline" size={18} color={colors.danger} />
        <Text style={s.quietText}>Delete workout</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        {open ? <Unload workout={workout} onKeep={() => setOpen(false)} onDeleted={onDeleted} /> : null}
      </Modal>
    </>
  );
}

function Unload({ workout, onKeep, onDeleted }: { workout: Workout; onKeep: () => void; onDeleted: () => void }) {
  const workouts = useStore((st) => st.workouts);
  const posted = useStore((st) => st.posts.some((p) => p.workoutId === workout.id));
  const unit = useStore((st) => st.profile.unit);
  const [holding, setHolding] = useState(false);
  /** 0 with every plate on, 1 with an empty bar. */
  const [off, setOff] = useState(0);
  const now = useRef(0);
  const gone = useRef(false);

  const remove = () => {
    if (gone.current) return;
    gone.current = true;
    buzz("success");
    useStore.getState().deleteWorkout(workout.id);
    onDeleted();
  };
  const finish = useRef(remove);
  finish.current = remove;

  useEffect(() => {
    if (!holding && now.current === 0) return;
    let frame = 0;
    let before: number | null = null;
    const tick = (time: number) => {
      // Capped, so a phone that freezes for a moment never finishes the hold by itself.
      const step = before === null ? 0 : Math.min(100, time - before);
      before = time;
      now.current = Math.min(1, Math.max(0, now.current + (holding ? step / HOLD_MS : -step / BACK_MS)));
      setOff(now.current);
      if (now.current === 1) finish.current();
      else if (holding || now.current > 0) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [holding]);

  const kg = workoutVolume(workout);
  const prs = workoutPRs(workout, workouts).length;
  const goes = [kg > 0 && formatVolume(kg, unit), count(workoutSetCount(workout), "set"), prs > 0 && count(prs, "PR"), posted && "its post"].filter(Boolean).join(" · ");
  // One plate for each exercise.
  const plates = Math.min(5, Math.max(1, workout.exercises.length));

  return (
    <View style={s.scrim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onKeep} accessibilityLabel="Close" />
      <View style={s.card} accessibilityViewIsModal>
        <View style={s.stage} aria-hidden>
          <Svg width="100%" height="100%" viewBox="0 56 320 124">
            <Barbell plates={plates} p={0.75 * (1 - off)} />
          </Svg>
        </View>
        <View style={s.body}>
          <Text style={font.title}>Unload this workout?</Text>
          <Text style={[font.body, { fontWeight: "700" }]}>{workout.name}</Text>
          <Text style={font.small}>{`${goes}. Once the bar is empty, it's gone for good.`}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Hold to delete"
            onPressIn={() => setHolding(true)}
            onPressOut={() => setHolding(false)}
            style={s.hold}
          >
            <View style={[s.fill, { width: `${off * 100}%` }]} />
            <Icon name="trash-outline" size={18} color={colors.danger} />
            <Text selectable={false} style={s.holdText}>
              {holding ? "Keep holding" : "Hold to delete"}
            </Text>
          </Pressable>
          <Button label="Keep it" variant="primary" onPress={onKeep} />
          {/* For keyboards, screen readers and hands that can't hold. */}
          <Pressable accessibilityRole="button" onPress={remove} style={({ pressed }) => [s.plain, pressed && { opacity: 0.6 }]}>
            <Text style={font.small}>Delete without holding</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  quiet: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, marginTop: space.lg },
  quietText: { color: colors.danger, fontSize: 15, fontWeight: "700" },
  scrim: { flex: 1, backgroundColor: colors.scrim, alignItems: "center", justifyContent: "center", padding: space.xl },
  card: { width: "100%", maxWidth: 380, overflow: "hidden", borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  stage: { width: "100%", aspectRatio: 320 / 124, backgroundColor: scene.bg },
  body: { padding: space.xl, paddingBottom: space.sm, gap: space.sm },
  hold: { minHeight: 52, marginTop: space.md, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, overflow: "hidden", borderRadius: radius.md, borderWidth: 1, borderColor: colors.danger, userSelect: "none" },
  fill: { position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: colors.danger, opacity: 0.3 },
  // Readable on the card and on the red as it passes.
  holdText: { color: colors.text, fontSize: 15, fontWeight: "700" },
  plain: { minHeight: 44, alignItems: "center", justifyContent: "center" },
}));
