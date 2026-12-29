/** Easy moves before a workout, one at a time. Nothing here is saved. */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ExerciseDemo } from "../components/ExerciseDemo";
import { Text } from "../components/Text";
import { Button, Icon, IconButton, usePageStyle } from "../components/ui";
import { useOpenWorkout } from "../lib/useStartWorkout";
import { warmupFor } from "../lib/warmup";
import { useStore } from "../store";
import { colors, font, plate, radius, space, themedStyles } from "../theme";

export default function Warmup() {
  const { routineId, planDayId, listen, skipInjured } = useLocalSearchParams<{ routineId?: string; planDayId?: string; listen?: string; skipInjured?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pageStyle = usePageStyle();
  const open = useOpenWorkout();
  const routine = useStore((s) => s.routines.find((r) => r.id === routineId));
  const planDay = useStore((s) => s.plan?.days.find((d) => d.id === planDayId));
  const injuries = useStore((s) => s.injuries);
  const moves = warmupFor(routine?.exercises.map((e) => e.exerciseId) ?? planDay?.exercises.flatMap((e) => e.exerciseId ?? []) ?? [], injuries);
  const [at, setAt] = useState(0);
  const [done, setDone] = useState<string[]>([]);
  const [width, setWidth] = useState(0);
  const current = moves[at];
  const start = () => open({ routineId: routine?.id, planDayId: planDay?.id, listen: listen === "hands_free" ? listen : undefined, skipInjured: skipInjured === "1" ? "1" : undefined, replace: true });

  const next = () => {
    if (!current) return;
    const ticked = [...new Set([...done, current.id])];
    setDone(ticked);
    const left = moves.findIndex((m) => !ticked.includes(m.id));
    setAt(left === -1 ? moves.length : left);
  };

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/train"))} size={24} color={colors.text} />
        <Text style={[font.heading, { flex: 1 }]} accessibilityRole="header">
          Warm-up
        </Text>
        {current ? <Button label="Skip" variant="ghost" small onPress={start} /> : null}
      </View>
      <ScrollView contentContainerStyle={s.body}>
        {current ? (
          <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={s.now}>
            {width > 0 ? <ExerciseDemo key={current.id} exerciseId={current.id} width={width} /> : null}
            <View style={s.words}>
              <Text style={s.name}>{current.name}</Text>
              <Text style={s.amount}>{current.amount}</Text>
              <Text style={font.small}>{current.cue}</Text>
            </View>
          </View>
        ) : (
          <View style={[s.now, s.words]}>
            <Text style={s.name}>You're warm</Text>
            <Text style={font.small}>Make your first set a light one.</Text>
          </View>
        )}
        <View>
          {moves.map((m, i) => {
            const ticked = done.includes(m.id);
            return (
              <Pressable
                key={m.id}
                accessibilityRole="button"
                accessibilityLabel={`${m.name}, ${m.amount}${ticked ? ", done" : ""}`}
                onPress={() => setAt(i)}
                style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
              >
                <Icon name={ticked ? "checkmark-circle" : "ellipse-outline"} size={22} color={ticked ? colors.success : i === at ? colors.accent : colors.textFaint} />
                <Text style={[font.body, { flex: 1 }, i === at && { color: colors.accent, fontWeight: "700" }]}>{m.name}</Text>
                <Text style={font.small}>{m.amount}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={font.small}>Stop if something hurts.</Text>
      </ScrollView>
      <View style={[s.bottom, { paddingBottom: insets.bottom + space.lg }]}>
        {current ? <Button label="Done, next" icon="checkmark" variant="primary" onPress={next} /> : <Button label="Start workout" icon="play" variant="primary" onPress={start} />}
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  body: { width: "100%", maxWidth: 480, alignSelf: "center", padding: space.lg, gap: space.lg },
  now: { borderRadius: radius.lg, overflow: "hidden", backgroundColor: colors.card },
  words: { padding: space.lg, gap: 4 },
  name: { color: colors.text, ...plate, fontSize: 40, lineHeight: 42 },
  amount: { color: colors.accent, fontSize: 16, fontWeight: "700" },
  row: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: space.md },
  bottom: { width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: space.lg, paddingTop: space.md },
}));
