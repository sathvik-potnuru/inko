/**
 * The demo's guide on screen: a small tip that points at the real button, and a
 * list of all steps behind "Guide" at the top.
 *
 * The tip never blocks the app. There is no dark layer behind it, so people can
 * use what it points at, do something else, skip it, or put it away. What it says
 * comes from lib/guide.ts.
 */
import { usePathname, useRouter } from "expo-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type HostInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { resetDemo } from "../lib/demo";
import { hideTips, markSteps, nextTip, showStep, skipStep, useDemo } from "../lib/demoMode";
import { PRAISE, stepById, STEPS, stepsFromChange, stepsFromPage, tipFor, type StepId, type TargetId, type TipAction } from "../lib/guide";
import { measure, measurePart, placeTip, type Box } from "../lib/guideTargets";
import { useLayout } from "../lib/layout";
import { useReducedMotion } from "../lib/platform";
import { useOpenWorkout } from "../lib/useStartWorkout";
import { voiceAvailable } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";
import { useLeaveDemo } from "./DemoBar";
import { useKeypadOpen } from "./Keypad";
import { Text } from "./Text";
import { Button, Icon, IconButton } from "./ui";

const TIP_WIDTH = 330;

export function Guide() {
  const on = useDemo((st) => st.on);
  return on ? <GuideInDemo /> : null;
}

function GuideInDemo() {
  const path = usePathname();
  const showing = useDemo((st) => st.showing);
  const list = useDemo((st) => st.list);
  const keypad = useKeypadOpen();
  useEffect(() => markSteps(stepsFromPage(path, useDemo.getState().showing)), [path, showing]);
  useEffect(() => useStore.subscribe((s, prev) => markSteps(stepsFromChange(s, prev))), []);
  if (list) return <StepList />;
  // The keypad needs the room, and typing a number is part of a step.
  return showing && !keypad ? <Tip /> : null;
}

/** Starts Arjun's chest day, or opens the workout that's going. */
function useAction() {
  const router = useRouter();
  const openWorkout = useOpenWorkout();
  return (action: TipAction) => {
    if (action === "progress") router.navigate("/progress");
    else openWorkout({ routineId: useStore.getState().routines.find((r) => r.name === "Push 1")?.id });
  };
}

function Tip() {
  const path = usePathname();
  const st = useDemo();
  const lang = useStore((s) => s.language);
  const inWorkout = useStore((s) => s.active !== null);
  const act = useAction();
  const { leave, leaving } = useLeaveDemo();
  const { showing } = st;

  if (showing === "hello") {
    return (
      <Bubble title="This is Arjun's gym" target={null}>
        <Text style={s.text}>Arjun is made up, so press anything you like. Want a few tips on the way? You can skip any of them.</Text>
        <View style={s.buttons}>
          <Button small variant="primary" label="Show me" style={s.button} onPress={nextTip} />
          <Button small variant="ghost" label="I'll look around" style={s.button} onPress={hideTips} />
        </View>
      </Bubble>
    );
  }
  if (showing === "end") {
    return (
      <Bubble title="That's Inko" target={null}>
        <Text style={s.text}>Your own starts empty, and nothing from here comes along. Or stay and look around.</Text>
        <View style={s.buttons}>
          <Button small variant="primary" label="Start my own" style={s.button} disabled={leaving} onPress={leave} />
          <Button small variant="ghost" label="Keep looking" style={s.button} onPress={hideTips} />
        </View>
      </Bubble>
    );
  }
  if (!showing) return null;

  if (st.praise) {
    const { title, text, at } = PRAISE[showing];
    return (
      <Bubble key={`${showing}-done`} title={title} done target={at?.[path.startsWith("/history/") ? "/history" : path] ?? null}>
        <Text style={s.text}>{text}</Text>
        <View style={s.buttons}>
          <Button small variant="primary" label="Next" style={s.button} onPress={nextTip} />
        </View>
      </Bubble>
    );
  }

  const tip = tipFor(showing, { path, inWorkout, lang, voice: voiceAvailable, touch: st.touch, mic: st.mic });
  const label = { start: "Start Push 1", resume: "Open the workout", progress: "Open Progress" } as const;
  return (
    <Bubble key={showing} title={tip.title ?? stepById(showing).title} target={tip.target}>
      {tip.text ? <Text style={s.text}>{tip.text}</Text> : null}
      {tip.say ? <Text style={s.say}>{`"${tip.say}"`}</Text> : null}
      <View style={s.buttons}>
        {tip.action ? <Button small variant="primary" label={label[tip.action]} style={s.button} onPress={() => act(tip.action!)} /> : null}
        {tip.other ? <Button small label={tip.other === "touch" ? (showing === "ask" ? "No mic" : "Type it instead") : "Use the mic"} style={s.button} onPress={() => useDemo.setState({ touch: tip.other === "touch" })} /> : null}
        <Button small variant="ghost" label="Skip" style={s.button} onPress={skipStep} />
      </View>
    </Bubble>
  );
}

/** Follows a part of the screen while pages scroll, turn and change size. Null when it isn't there. */
function useBoxes(target: TargetId | null, root: React.RefObject<HostInstance | null>) {
  const [boxes, setBoxes] = useState<{ target: Box | null; clear: Box | null }>({ target: null, clear: null });
  useEffect(() => {
    let live = true;
    const look = async () => {
      const [frame, part, bar] = await Promise.all([measure(root.current), target ? measurePart(target) : null, /* Tips stay above the whole voice bar, so Inko's answer is never covered. */ target === "mic" ? measurePart("voice") : null]);
      if (!live) return;
      // The app can be narrower than the window, so everything is counted from its own corner.
      const inside = (b: Box | null) => b && frame && { ...b, x: Math.round(b.x - frame.x), y: Math.round(b.y - frame.y) };
      const seen = part && frame && part.y + part.height > frame.y && part.y < frame.y + frame.height ? inside(part) : null;
      const next = { target: seen, clear: inside(bar) };
      setBoxes((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    void look();
    // Nothing tells us when a part moves, so we look a few times a second, only while a tip is showing.
    const id = setInterval(() => void look(), 200);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [target, root]);
  return boxes;
}

/** The tip's box. With a target it sits beside it with an arrow and a ring. Without one it waits at the bottom. */
function Bubble({ title, target, done, children }: { title: string; target: TargetId | null; done?: boolean; children: ReactNode }) {
  const root = useRef<HostInstance>(null);
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const window = useWindowDimensions();
  const [screen, setScreen] = useState({ width: 0, height: 0 });
  const [size, setSize] = useState({ width: 0, height: 0 });
  const boxes = useBoxes(target, root);
  const width = Math.min(TIP_WIDTH, window.width - 24);
  const spot = boxes.target && size.height > 0 && screen.height > 0 ? placeTip(screen, size, boxes.target, boxes.clear) : null;
  const large = layout === "medium" || layout === "wide";
  // Without a target it stays clear of the tabs and of the buttons at the bottom of a workout.
  const waiting = { bottom: (large ? space.xl : 84) + insets.bottom, ...(large ? { right: space.xl } : { alignSelf: "center" as const }) };

  return (
    <View ref={root} collapsable={false} pointerEvents="box-none" style={s.layer} onLayout={(e) => setScreen(e.nativeEvent.layout)}>
      {boxes.target ? <Ring box={boxes.target} /> : null}
      <View
        role="status"
        aria-label="Guide"
        accessibilityLiveRegion="polite"
        onLayout={(e) => setSize(e.nativeEvent.layout)}
        style={[s.tip, { width }, spot ? { left: spot.left, top: spot.top } : waiting]}
      >
        {spot ? <View style={[s.arrow, { left: spot.arrow - 7 }, spot.above ? s.arrowDown : s.arrowUp]} /> : null}
        <View style={s.head}>
          {done ? <Icon name="checkmark-circle" size={22} color={colors.success} /> : null}
          <Text style={s.title}>{title}</Text>
          <View style={s.close}>
            <IconButton name="close" label="Hide the tips" size={20} onPress={hideTips} />
          </View>
        </View>
        {children}
      </View>
    </View>
  );
}

/** A ring around the part to use. It beats three times to catch the eye, then stays still. */
function Ring({ box }: { box: Box }) {
  const calm = useReducedMotion();
  const beat = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (calm !== false) return;
    const native = Platform.OS !== "web";
    const move = Animated.loop(
      Animated.sequence([
        Animated.timing(beat, { toValue: 1.12, duration: 350, useNativeDriver: native }),
        Animated.timing(beat, { toValue: 1, duration: 350, useNativeDriver: native }),
      ]),
      { iterations: 3 },
    );
    move.start();
    return () => move.stop();
  }, [calm, beat]);
  // A wide row would grow over the edge of the screen, so only small parts beat.
  const small = box.width < 120;
  const pad = small ? 7 : 6;
  const ring = { left: box.x - pad, top: box.y - pad, width: box.width + pad * 2, height: box.height + pad * 2 };
  return <Animated.View pointerEvents="none" style={[s.ring, ring, { borderRadius: small ? radius.pill : radius.md }, small && { transform: [{ scale: beat }] }]} />;
}

/** Every step, in any order. Opened from the top of the page. */
function StepList() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const done = useDemo((st) => st.done);
  const skipped = useDemo((st) => st.skipped);
  const { leave, leaving } = useLeaveDemo();
  const close = () => useDemo.setState({ list: false });

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const startOver = () => {
    router.dismissTo("/");
    resetDemo();
  };

  return (
    <View style={[s.scrim, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close the guide" />
      <View style={s.panel} role="dialog" aria-label="Guide to the demo">
        <View style={s.head}>
          <View style={{ flex: 1 }}>
            <Text style={font.title}>Things to try</Text>
            <Text style={font.small}>Pick any, in any order.</Text>
          </View>
          <IconButton name="close" label="Close the guide" size={24} color={colors.text} onPress={close} />
        </View>
        <ScrollView style={{ flexShrink: 1 }}>
          {STEPS.map(({ id, title }) => (
            <Row key={id} id={id} title={title} state={done.includes(id) ? "Done" : skipped.includes(id) ? "Skipped" : null} />
          ))}
        </ScrollView>
        <Button label="Start my own" icon="arrow-forward" disabled={leaving} onPress={leave} />
        <Button label="Start the demo over" variant="ghost" onPress={startOver} />
      </View>
    </View>
  );
}

function Row({ id, title, state }: { id: StepId; title: string; state: "Done" | "Skipped" | null }) {
  const done = state === "Done";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}${state ? `, ${state.toLowerCase()}` : ""}. Show me`} onPress={() => showStep(id)} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
      <Icon name={done ? "checkmark-circle" : "ellipse-outline"} size={24} color={done ? colors.success : colors.textMuted} />
      <Text style={[font.body, { flex: 1, fontWeight: "600" }]}>{title}</Text>
      {state === "Skipped" ? <Text style={font.small}>Skipped</Text> : null}
      <Icon name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const s = themedStyles(() => ({
  layer: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 80 },
  tip: {
    position: "absolute",
    padding: space.lg,
    paddingTop: space.md,
    gap: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.accent,
    backgroundColor: colors.card,
  },
  arrow: { position: "absolute", width: 14, height: 14, backgroundColor: colors.card, borderColor: colors.accent, transform: [{ rotate: "45deg" }] },
  arrowDown: { bottom: -8, borderRightWidth: 1, borderBottomWidth: 1 },
  arrowUp: { top: -8, borderLeftWidth: 1, borderTopWidth: 1 },
  ring: { position: "absolute", borderWidth: 2.5, borderColor: colors.accent },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm },
  title: { flex: 1, color: colors.text, fontSize: 17, lineHeight: 24, fontWeight: "700" },
  close: { marginRight: -space.sm, marginVertical: -space.xs },
  text: { color: colors.textMuted, fontSize: 14, lineHeight: 21 },
  say: { color: colors.accent, fontSize: 18, lineHeight: 28, fontWeight: "700" },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: space.sm, marginTop: space.xs },
  button: { minHeight: 44 },
  scrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.scrim, alignItems: "center", justifyContent: "center", paddingHorizontal: space.lg, zIndex: 90 },
  panel: { width: "100%", maxWidth: 440, maxHeight: "100%", backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, padding: space.lg, gap: space.md },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
}));
