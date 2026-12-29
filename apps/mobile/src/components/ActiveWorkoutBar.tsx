import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { formatClock } from "../lib/format";
import { confirm, useNow } from "../lib/platform";
import { useStore } from "../store";
import { colors, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon } from "./ui";

/** The workout shrunk to a bar above the tabs: resume it or discard it. */
export function ActiveWorkoutBar({ bottom }: { bottom: number }) {
  const active = useStore((s) => s.active);
  const rest = useStore((s) => s.rest);
  const router = useRouter();
  const now = useNow();
  if (!active) return null;

  const restLeft = rest ? Math.ceil((rest.endsAt - now) / 1000) : 0;
  const discard = () =>
    confirm("Discard workout?", "Nothing from this workout will be saved. This can't be undone.", "Discard", () =>
      useStore.getState().discardWorkout(),
    { cancelLabel: "Keep it" });

  return (
    <View style={[s.bar, { bottom }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Resume workout" onPress={() => router.push("/workout")} style={s.info}>
        <View style={s.dot} />
        <View style={{ flex: 1 }}>
          <Text style={s.title} numberOfLines={1}>
            {active.name}
          </Text>
          <Text style={s.sub}>
            {formatClock((now - new Date(active.startedAt).getTime()) / 1000)}
            {restLeft > 0 ? `  ·  Rest ${formatClock(restLeft)}` : ""}
          </Text>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Discard workout" onPress={discard} hitSlop={6} style={s.discard}>
        <Icon name="trash-outline" size={18} color={colors.danger} />
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push("/workout")} style={s.resume}>
        <Text style={s.resumeText}>Resume</Text>
      </Pressable>
    </View>
  );
}

const s = themedStyles(() => ({
  bar: {
    position: "absolute",
    left: space.md,
    right: space.md,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    backgroundColor: colors.cardRaised,
    borderRadius: radius.lg,
    paddingVertical: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.sm,
    shadowColor: "#000",
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  info: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: 4 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.success },
  title: { color: colors.text, fontWeight: "700", fontSize: 15 },
  sub: { color: colors.textMuted, fontSize: 13, fontVariant: ["tabular-nums"] },
  discard: { width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center", backgroundColor: colors.dangerSoft },
  resume: { height: 38, paddingHorizontal: space.lg, borderRadius: radius.md, backgroundColor: colors.accent, justifyContent: "center" },
  resumeText: { color: colors.onAccent, fontWeight: "700", fontSize: 14 },
}));
