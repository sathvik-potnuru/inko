/**
 * Inko's cat saying hello over Home. "Hi" the very first time is large and waits for an
 * answer. After that it's small, at the bottom right, says good morning, afternoon or
 * evening once a day, and leaves by itself.
 * Tapping the cat makes it talk again.
 */
import { usePathname } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BackHandler, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useDemo } from "../lib/demoMode";
import { hushDevice, sayOnDevice } from "../lib/deviceVoice";
import { helloDue, helloWords, talkMs, useJustNamed, type Hello } from "../lib/greeter";
import { useLayout } from "../lib/layout";
import { useReducedMotion } from "../lib/platform";
import { hush, say, unlockSpeaker } from "../lib/speak";
import { dayKey } from "../lib/stats";
import { voiceAvailable } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";
import { GymCat } from "./GymCat";
import { Text } from "./Text";
import { Button, IconButton } from "./ui";

/** After Inko's opening on Home, so they don't move at the same time. */
const WAIT_MS = 2400;
const STAY_MS = 7000;
const WAVE_MS = 2600;

export function Greeter() {
  const home = usePathname() === "/";
  const demo = useDemo((st) => st.on);
  const name = useStore((st) => st.profile.name);
  const busy = useStore((st) => st.active !== null);
  const settings = useStore((st) => st.greeter);
  const just = useJustNamed((st) => st.just);
  const [kind, setKind] = useState<Hello | null>(null);
  /** They just tapped "Let's go", so it may speak. */
  const [tapped, setTapped] = useState(false);
  const now = new Date();
  const today = dayKey(now);
  const due = home && name && !demo && !busy ? helloDue(settings, now, just) : null;

  useEffect(() => {
    if (!due) return;
    const come = setTimeout(
      () => {
        setKind(due);
        setTapped(just);
        useJustNamed.setState({ just: false });
        useStore.setState((st) => ({ greeter: { ...st.greeter, day: today } }));
      },
      just ? 300 : WAIT_MS,
    );
    return () => clearTimeout(come);
  }, [due, today, just]);

  // Leaving Home or starting a workout sends it away.
  const away = !home || busy || !name;
  useEffect(() => {
    if (away) setKind(null);
  }, [away]);

  return kind && !away ? <HelloCard key={kind} kind={kind} aloud={tapped} name={name} onClose={() => setKind(null)} /> : null;
}

function HelloCard({ kind, aloud, name, onClose }: { kind: Hello; aloud: boolean; name: string; onClose: () => void }) {
  const calm = useReducedMotion();
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const language = useStore((st) => st.language);
  const words = useMemo(() => helloWords(kind, name, language), [kind, name, language]);
  const large = kind === "hi";
  const [ms, setMs] = useState(0);
  /** When it began to talk, and when it stops, on the same clock as `ms`. */
  const [talk, setTalk] = useState<{ from: number; to: number } | null>(null);
  const clock = useRef(0);
  const born = useRef(0);
  const close = useRef(onClose);
  close.current = onClose;

  const speak = useCallback(
    (aloud: boolean) => {
      const from = clock.current;
      const text = `${words.title} ${words.more}`;
      setTalk({ from, to: from + talkMs(text) });
      if (!aloud || !useStore.getState().speakReplies) return;
      const done = () => setTalk((now) => (now?.from === from ? null : now));
      if (sayOnDevice(text, words.lang, done)) return setTalk({ from, to: from + 60_000 });
      // The mouth goes on for about as long as the words take, also when the voice can't be reached.
      if (voiceAvailable) void say(words.aloud, words.lang);
    },
    [words],
  );

  useEffect(() => {
    // A voice nobody asked for is a surprise in a gym, so the daily hello is quiet until it's tapped.
    speak(aloud);
    return () => {
      hush();
      hushDevice();
    };
  }, [speak, aloud]);

  useEffect(() => {
    if (calm !== false) return;
    let frame = 0;
    const tick = (now: number) => {
      born.current ||= now;
      clock.current = now - born.current;
      setMs(clock.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [calm]);

  // Android's back button closes the large one, like any pop-up.
  useEffect(() => {
    if (!large || Platform.OS === "web") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      close.current();
      return true;
    });
    return () => back.remove();
  }, [large]);

  // It stays while it's still talking or was just tapped.
  useEffect(() => {
    if (large) return;
    const leave = setTimeout(() => close.current(), STAY_MS);
    return () => clearTimeout(leave);
  }, [large, talk?.from]);

  const talking = calm === false && talk && ms < talk.to ? ms - talk.from : null;
  const again = () => {
    unlockSpeaker();
    speak(true);
  };
  const cat = (
    <Pressable accessibilityRole="button" accessibilityLabel="Inko's cat. Say it again" onPress={again} style={({ pressed }) => pressed && { transform: [{ scale: 0.95 }] }}>
      <GymCat size={large ? 210 : 104} ms={ms} talking={talking} waving={ms - (talk?.from ?? -WAVE_MS) < WAVE_MS || calm !== false} />
    </Pressable>
  );
  // It rises into view in a fifth of a second.
  const rise = calm === false ? Math.min(1, ms / 200) : 1;
  const move = { opacity: rise, transform: [{ translateY: (1 - rise) * 24 }] };

  if (large) {
    return (
      <View style={s.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[s.card, move]} accessibilityViewIsModal>
          <View style={s.bubble} accessibilityLiveRegion="polite">
            <Text style={[font.title, { textAlign: "center" }]}>{words.title}</Text>
            <Text style={[font.body, { textAlign: "center", color: colors.textMuted }]}>{words.more}</Text>
            <View style={s.tipDown} />
          </View>
          {cat}
          <Button label="Let's lift" variant="primary" style={{ alignSelf: "stretch" }} onPress={onClose} />
        </View>
      </View>
    );
  }
  const bar = layout === "app" || layout === "narrow";
  return (
    <View style={[s.corner, { bottom: insets.bottom + (bar ? 76 : space.xl) }, move]} pointerEvents="box-none">
      <View style={[s.bubble, s.small]} accessibilityLiveRegion="polite">
        <Text style={[font.heading, { flexShrink: 1 }]}>{words.title}</Text>
        <IconButton name="close" label="Close" onPress={onClose} />
        <View style={s.tipSide} pointerEvents="none">
          <View style={s.tipRight} />
        </View>
      </View>
      {cat}
    </View>
  );
}

const s = themedStyles(() => ({
  scrim: { ...StyleSheet.absoluteFill, zIndex: 40, alignItems: "center", justifyContent: "center", padding: space.xl, backgroundColor: colors.scrim },
  card: { width: "100%", maxWidth: 380, alignItems: "center", gap: space.lg, padding: space.xl, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  bubble: { alignSelf: "stretch", gap: space.xs, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.bg },
  tipDown: { position: "absolute", bottom: -8, alignSelf: "center", left: "48%", width: 14, height: 14, borderRightWidth: 1, borderBottomWidth: 1, borderColor: colors.accent, backgroundColor: colors.bg, transform: [{ rotate: "45deg" }] },
  corner: { position: "absolute", left: space.lg, right: space.lg, zIndex: 30, flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: space.md },
  small: { flexDirection: "row", alignItems: "center", alignSelf: "center", flexShrink: 1, paddingVertical: space.xs, paddingRight: space.xs },
  /** As tall as the bubble, so the tip stays in its middle when the words take a second line. */
  tipSide: { position: "absolute", right: -8, top: 0, bottom: 0, justifyContent: "center" },
  tipRight: { width: 14, height: 14, borderRightWidth: 1, borderTopWidth: 1, borderColor: colors.accent, backgroundColor: colors.bg, transform: [{ rotate: "45deg" }] },
}));
