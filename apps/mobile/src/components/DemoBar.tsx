/**
 * The line at the top of every page in the demo, and the guide it opens. The line
 * says that nothing is saved. In a workout it shows the next thing to say
 * instead, because that's where people wonder what to do.
 */
import { usePathname, useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { leaveDemo, resetDemo } from "../lib/demo";
import { markSteps, useDemo } from "../lib/demoMode";
import { isEmbedded } from "../lib/embed";
import { nextStep, STEPS, stepsFromChange, stepsFromPage, wordsToSay, type Step } from "../lib/guide";
import { notify } from "../lib/platform";
import { useOpenWorkout } from "../lib/useStartWorkout";
import { voiceAvailable } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Button, Icon, IconButton } from "./ui";

/** Puts the line above the app while the demo is on. Outside the demo it changes nothing. */
export function DemoFrame({ children }: { children: ReactNode }) {
  const on = useDemo((st) => st.on);
  const insets = useSafeAreaInsets();
  // The line already keeps clear of the phone's status bar, so the pages below it don't have to.
  return (
    <SafeAreaInsetsContext.Provider value={on ? { ...insets, top: 0 } : insets}>
      {on ? <DemoBar top={insets.top} /> : null}
      <View style={{ flex: 1 }}>{children}</View>
    </SafeAreaInsetsContext.Provider>
  );
}

function useLeave() {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    leaveDemo()
      .then(() => Platform.OS !== "web" && router.replace("/welcome"))
      .catch(() => {
        setLeaving(false);
        notify("Couldn't leave the demo", "Your own data couldn't be read from this phone. Close Inko and open it again.");
      });
  };
  return { leave, leaving };
}

/** Back to Home with a new sample gym and the guide unticked. */
function useStartOver() {
  const router = useRouter();
  return () => {
    router.dismissTo("/");
    resetDemo();
  };
}

/** What to say or tap for a step. Without a voice server there is nothing to say. */
function useWords(step: Step | null): string | null {
  const lang = useStore((st) => st.language);
  return step && voiceAvailable ? wordsToSay(step, lang) : null;
}

function DemoBar({ top }: { top: number }) {
  const path = usePathname();
  const done = useDemo((st) => st.done);
  const { leave, leaving } = useLeave();
  const startOver = useStartOver();

  useEffect(() => markSteps(stepsFromPage(path, useStore.getState().active !== null, useDemo.getState().done)), [path]);
  useEffect(() => useStore.subscribe((s, prev) => markSteps(stepsFromChange(s, prev))), []);

  // Looking at Progress can wait while someone is in a workout.
  const step = nextStep(path === "/workout" ? [...done, "progress"] : done);
  const words = useWords(step);
  const text =
    step === null
      ? "Ready to start your own?"
      : path !== "/workout"
        ? "Demo. Nothing is saved."
        : words
          ? `Try saying "${words}"`
          : step.title;

  return (
    <View style={[s.bar, { paddingTop: top }]}>
      <Text style={s.barText} numberOfLines={2} accessibilityLiveRegion="polite">
        {text}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Guide, ${done.length} of ${STEPS.length} done`} onPress={() => useDemo.setState({ guide: true })} style={({ pressed }) => [s.barButton, pressed && { opacity: 0.7 }]}>
        <Text style={s.barGuide}>
          Guide {done.length}/{STEPS.length}
        </Text>
      </Pressable>
      {/* The showcase's phone has nowhere to exit to, so it starts over instead. */}
      {isEmbedded() ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Start the demo over" onPress={startOver} style={({ pressed }) => [s.barButton, pressed && { opacity: 0.7 }]}>
          <Text style={s.barExit}>Start over</Text>
        </Pressable>
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel="Exit the demo" disabled={leaving} onPress={leave} style={({ pressed }) => [s.barButton, pressed && { opacity: 0.7 }]}>
          <Text style={s.barExit}>Exit</Text>
        </Pressable>
      )}
    </View>
  );
}

/** The guide itself. It lies over the app, like Inko's pop-ups. */
export function DemoGuide() {
  const open = useDemo((st) => st.on && st.guide);
  return open ? <Guide /> : null;
}

const close = () => useDemo.setState({ guide: false });

function Guide() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const path = usePathname();
  const openWorkout = useOpenWorkout();
  const done = useDemo((st) => st.done);
  const active = useStore((st) => st.active);
  const { leave, leaving } = useLeave();
  const next = nextStep(done);

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (step: Step) => {
    close();
    if (step.id === "progress") return router.navigate("/progress");
    if (path === "/workout" && active) return;
    // The steps after the first set need a workout too, also when it was discarded.
    openWorkout({ routineId: useStore.getState().routines.find((r) => r.name === "Push 1")?.id });
  };

  const startOver = useStartOver();

  return (
    <View style={[s.scrim, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close the guide" />
      <View style={s.panel} role="dialog" aria-label="Guide to the demo">
        <View style={s.head}>
          <View style={{ flex: 1 }}>
            <Text style={font.title}>{next ? "Try Inko" : "You've tried it all"}</Text>
            <Text style={font.small}>
              {next ? "This gym belongs to Arjun, who is made up. Change anything you like: nothing is saved." : "Your own Inko starts empty, and nothing from here comes along."}
            </Text>
          </View>
          <IconButton name="close" label="Close the guide" size={24} color={colors.text} onPress={close} />
        </View>
        <ScrollView style={{ flexShrink: 1 }}>
          {STEPS.map((step, i) => (
            <Row key={step.id} step={step} number={i + 1} done={done.includes(step.id)} next={step === next} go={() => go(step)} label={step.id === "progress" ? "Open Progress" : active ? "Open the workout" : "Start Push 1"} />
          ))}
        </ScrollView>
        {next ? null : <Button label="Start my own" icon="arrow-forward" variant="primary" disabled={leaving} onPress={leave} />}
        <Button label="Start the demo over" variant="ghost" onPress={startOver} />
      </View>
    </View>
  );
}

function Row({ step, number, done, next, go, label }: { step: Step; number: number; done: boolean; next: boolean; go: () => void; label: string }) {
  const words = useWords(step);
  return (
    <View style={s.row}>
      <View style={[s.mark, next && { borderColor: colors.accent }, done && { backgroundColor: colors.success, borderColor: colors.success }]} accessible accessibilityLabel={done ? "Done" : `Step ${number}`}>
        {done ? <Icon name="checkmark" size={16} color={colors.bg} /> : <Text style={[s.markText, next && { color: colors.accent }]}>{number}</Text>}
      </View>
      <View style={{ flex: 1, gap: space.xs }}>
        <Text style={[font.body, { fontWeight: next ? "700" : "500" }, done && { color: colors.textMuted }]}>{step.title}</Text>
        {/* Only the next step explains itself, so the list stays short enough for a phone. */}
        {next ? (
          <>
            {words ? <Text style={s.say}>{`Say "${words}"`}</Text> : null}
            <Text style={font.small}>{step.hint}</Text>
            <Button small label={label} variant="primary" style={{ alignSelf: "flex-start", minHeight: 44, marginTop: space.xs }} onPress={go} />
          </>
        ) : null}
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  bar: { flexDirection: "row", alignItems: "center", paddingLeft: space.lg, paddingRight: space.sm, backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  barText: { flex: 1, color: colors.text, fontSize: 13, lineHeight: 18, fontWeight: "600" },
  barButton: { minHeight: 44, minWidth: 44, paddingHorizontal: space.sm, alignItems: "center", justifyContent: "center" },
  barGuide: { color: colors.accent, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  barExit: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
  scrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.scrim, alignItems: "center", justifyContent: "center", paddingHorizontal: space.lg, zIndex: 90 },
  panel: { width: "100%", maxWidth: 440, maxHeight: "100%", backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, padding: space.lg, gap: space.md },
  head: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  row: { flexDirection: "row", gap: space.md, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  mark: { width: 26, height: 26, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  markText: { color: colors.textMuted, fontSize: 13, fontWeight: "700" },
  say: { color: colors.accent, fontSize: 17, lineHeight: 26, fontWeight: "700" },
}));
