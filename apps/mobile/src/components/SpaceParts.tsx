/** The parts Community and a space's page share: a member's workout, the feed, and the sharing switch. */
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import type { MuscleGroup } from "@inko/shared";
import { initials, timeAgo } from "../lib/community";
import { exerciseById, MUSCLE_GROUPS } from "../lib/exercises";
import { formatDuration, formatVolume, formatWeight } from "../lib/format";
import { FEED_PAGE, loadFeed, SpaceProblem, type BestSet, type Space, type SpaceWorkout } from "../lib/spaces";
import { onSyncStatus } from "../lib/sync";
import type { Unit } from "../lib/types";
import { useStore } from "../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../theme";
import { EquipmentBadge } from "./ExerciseDemo";
import { Text } from "./Text";
import { Button, Icon } from "./ui";

/** Always the same colour for the same person. */
const tintOf = (id: string): MuscleGroup => MUSCLE_GROUPS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 0) % MUSCLE_GROUPS.length]!;

export function Avatar({ id, name, size = 40 }: { id: string; name: string; size?: number }) {
  const color = muscleColors[tintOf(id)];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: color + "33" }}>
      <Text style={{ color, fontSize: size * 0.35, fontWeight: "800" }}>{initials(name) || "?"}</Text>
    </View>
  );
}

function bestText(best: BestSet, unit: Unit): string {
  if (best.seconds) return `${best.seconds} sec`;
  const reps = best.reps ?? 0;
  return best.weight_kg ? `${formatWeight(best.weight_kg, unit)} × ${reps}` : `${reps} reps`;
}

/** @param spaces the spaces to name under the person, or nothing on a space's own page */
export function MemberWorkout({ workout: w, spaces }: { workout: SpaceWorkout; spaces?: Space[] }) {
  const unit = useStore((s) => s.profile.unit);
  const person = w.person || "Someone";
  const where = spaces?.filter((x) => w.space_ids.includes(x.id)).map((x) => x.name).join(", ");
  const sets = w.exercises.reduce((n, e) => n + e.sets, 0);
  const volume = w.exercises.reduce((n, e) => n + e.volume_kg, 0);
  return (
    <View style={s.post}>
      <View style={s.who}>
        <Avatar id={w.user_id} name={person} />
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{w.me ? `${person} (you)` : person}</Text>
          <Text style={s.when} numberOfLines={1}>
            {timeAgo(w.ended_at)}
            {where ? ` · ${where}` : ""}
          </Text>
        </View>
      </View>
      <Text style={s.title}>{w.name}</Text>
      <Text style={font.small}>
        {[formatDuration((Date.parse(w.ended_at) - Date.parse(w.started_at)) / 1000), `${sets} ${sets === 1 ? "set" : "sets"}`, ...(volume > 0 ? [formatVolume(volume, unit)] : [])].join(" · ")}
      </Text>
      <View style={s.exercises}>
        {w.exercises.map((e, i) => (
          <View key={i} style={s.exercise}>
            <EquipmentBadge exerciseId={e.exercise_id} size={40} />
            <Text style={s.exName} numberOfLines={1}>
              {e.sets} × {e.custom_name ?? exerciseById(e.exercise_id).name}
            </Text>
            <Text style={s.exBest}>{bestText(e.best, unit)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * Workouts from one space, or from all of them when `id` is null. Loads when the
 * page opens, and again when this phone has uploaded something.
 *
 * @param on false while there's nothing to load
 */
export function useSpaceFeed(id: string | null, on: boolean) {
  const [items, setItems] = useState<SpaceWorkout[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  /** Only the newest request may change the list. */
  const turn = useRef(0);

  const get = useCallback(
    async (after: SpaceWorkout[]) => {
      const mine = ++turn.current;
      try {
        const next = await loadFeed(id, after.at(-1)?.ended_at ?? null);
        if (mine !== turn.current) return;
        setItems([...after, ...next]);
        setMore(next.length === FEED_PAGE);
        setProblem(null);
      } catch (e) {
        if (mine === turn.current) setProblem(e instanceof SpaceProblem ? e.message : "Couldn't load the workouts. Try again.");
      } finally {
        if (mine === turn.current) setLoadingOlder(false);
      }
    },
    [id],
  );
  const reload = useCallback(() => void (on && get([])), [on, get]);
  useFocusEffect(reload);
  useEffect(() => onSyncStatus((st) => st.state === "synced" && reload()), [reload]);
  useEffect(() => () => void turn.current++, []);

  return {
    items,
    problem,
    reload,
    more,
    loadingOlder,
    older: () => {
      setLoadingOlder(true);
      void get(items ?? []);
    },
  };
}

/** Loading, a problem, or the button for older workouts. */
export function FeedEnd({ feed }: { feed: ReturnType<typeof useSpaceFeed> }) {
  if (feed.problem) return <Problem text={feed.problem} onRetry={feed.reload} />;
  if (!feed.items) return <ActivityIndicator color={colors.accent} style={{ marginVertical: space.xl }} />;
  return feed.more ? <Button label={feed.loadingOlder ? "Loading…" : "Show older"} onPress={feed.older} disabled={feed.loadingOlder} /> : null;
}

export function Problem({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <View style={s.problem} accessibilityRole="alert">
      <Icon name="alert-circle-outline" size={20} color={colors.danger} />
      <Text style={[font.body, { flex: 1 }]}>{text}</Text>
      {onRetry ? <Button small variant="ghost" label="Try again" onPress={onRetry} /> : null}
    </View>
  );
}

export function ShareSwitch({ on, onChange, disabled }: { on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Share my workouts here"
      aria-checked={on}
      accessibilityState={{ checked: on, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => onChange(!on)}
      style={({ pressed }) => [s.share, (pressed || disabled) && { opacity: 0.6 }]}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[font.body, { fontWeight: "700" }]}>Share my workouts here</Text>
        <Text style={font.small}>
          {on
            ? "Members see workouts you finish from when you turned this on: name, time, exercises, sets and best weights. Not your notes, goals, photos or injuries."
            : "Members can't see any of your workouts. You still see theirs."}
        </Text>
      </View>
      <View style={[s.track, on && { backgroundColor: colors.accent }]}>
        <View style={[s.knob, on && { backgroundColor: colors.onAccent, alignSelf: "flex-end" }]} />
      </View>
    </Pressable>
  );
}

const s = themedStyles(() => ({
  post: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md, gap: space.sm },
  who: { flexDirection: "row", alignItems: "center", gap: space.md },
  name: { color: colors.text, fontSize: 15, fontWeight: "700" },
  when: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  title: { color: colors.text, fontSize: 18, fontWeight: "800", marginTop: space.xs },
  exercises: { gap: space.sm, paddingTop: space.sm },
  exercise: { flexDirection: "row", alignItems: "center", gap: space.md },
  exName: { flex: 1, color: colors.text, fontSize: 14 },
  exBest: { color: colors.textMuted, fontSize: 13, fontVariant: ["tabular-nums"] },
  problem: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.dangerSoft, marginBottom: space.md },
  share: { flexDirection: "row", alignItems: "center", gap: space.lg, minHeight: 56 },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3, backgroundColor: colors.border },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.text },
}));
