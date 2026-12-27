/**
 * The frame around the welcome, sign-in and create-account pages: Inko's gym,
 * a language button and the form. On a phone the picture is on top. On a laptop
 * it fills the left half and the form is on the right.
 */
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Image, Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { REPLY_LANGUAGES } from "@inko/shared";
import { GREETINGS } from "../lib/greetings";
import { useLayout } from "../lib/layout";
import { askForMic } from "../lib/micPermission";
import { useReducedMotion } from "../lib/platform";
import { SIGN_IN_TEXT, type Lang } from "../lib/signInText";
import { voiceAvailable } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, font, radius, scene, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon, IconButton } from "./ui";

/** The picture's height compared with its width, and where the top of the bar is in it. */
const SHAPE = 0.62;
const BAR = 0.625;
const GREETING_MS = 5000;

/** The texts in the language the person picked, or English. */
export const useSignInText = () => SIGN_IN_TEXT[useStore((s) => s.language) ?? "en"];

/** The gym with "inko" standing on the bar, like the end of Home's opening. */
function Gym({ fadeTo, fadeTop = false }: { fadeTo: string; /** When the picture doesn't touch the top of the window. */ fadeTop?: boolean }) {
  const [width, setWidth] = useState(0);
  const height = width * SHAPE;
  const letters = Math.min(width * 0.18, 96);
  // The letters stand a little above the bar. In Noto Sans they end at 82% of a line of 1.2.
  const top = height * BAR - letters * 0.28 - letters * 0.985;
  return (
    <View accessible accessibilityLabel="inko" accessibilityRole="image" style={{ alignSelf: "stretch", height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Image source={require("../../assets/gym.jpg")} resizeMode="cover" style={{ width, height }} />
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="gymFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={fadeTo} stopOpacity={0} />
            <Stop offset="1" stopColor={fadeTo} stopOpacity={1} />
          </LinearGradient>
          <LinearGradient id="gymFadeTop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={fadeTo} stopOpacity={1} />
            <Stop offset="1" stopColor={fadeTo} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {fadeTop ? <Rect x={0} y={-1} width={width} height={height * 0.3} fill="url(#gymFadeTop)" /> : null}
        <Rect x={0} y={height * 0.72} width={width} height={height * 0.28 + 1} fill="url(#gymFade)" />
      </Svg>
      <View style={[s.name, { top }]}>
        <View style={{ alignItems: "center" }}>
          <Text style={[s.letters, { fontSize: letters, lineHeight: letters * 1.2 }]}>ı</Text>
          {/* The stem starts at 0.425, so the dot stays clear of it. */}
          <View style={[s.dot, { width: letters * 0.23, height: letters * 0.23, borderRadius: letters, top: letters * 0.065 }]} />
        </View>
        <Text style={[s.letters, { fontSize: letters, lineHeight: letters * 1.2 }]}>nko</Text>
      </View>
    </View>
  );
}

/** Inko's hello. It goes through all the languages until the person picks one. */
export function Greeting({ onPicture = false }: { onPicture?: boolean }) {
  const picked = useStore((st) => st.language);
  const calm = useReducedMotion();
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (picked || calm !== false) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % GREETINGS.length), GREETING_MS);
    return () => clearInterval(timer);
  }, [picked, calm]);
  const { hello, lead } = GREETINGS.find((g) => g.lang === picked) ?? GREETINGS[index]!;
  return (
    <View style={s.greeting}>
      <Text style={[s.hello, onPicture && { color: scene.text }]}>{hello}</Text>
      <Text style={[s.lead, onPicture && { color: scene.muted }]}>{lead}</Text>
    </View>
  );
}

function LanguageList({ onClose }: { onClose: () => void }) {
  const picked = useStore((st) => st.language) ?? "en";
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const pick = (language: Lang) => {
    useStore.setState({ language });
    onClose();
  };
  return (
    <View style={s.over}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={onClose} accessibilityLabel="Close languages" />
      <View style={s.list}>
        <Text style={[font.heading, { paddingHorizontal: space.md, paddingVertical: space.sm }]}>Language</Text>
        <ScrollView>
          {GREETINGS.map((g) => (
            <Pressable
              key={g.lang}
              accessibilityRole="radio"
              accessibilityLabel={g.english}
              aria-checked={g.lang === picked}
              onPress={() => pick(g.lang)}
              style={({ pressed }) => [s.language, (pressed || g.lang === picked) && { backgroundColor: colors.cardRaised }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.languageName}>{g.name}</Text>
                <Text style={font.small}>
                  {g.lang === "en" ? "" : g.english}
                  {(REPLY_LANGUAGES as readonly string[]).includes(g.lang) ? "" : " · Inko talks back in English"}
                </Text>
              </View>
              {g.lang === picked ? <Icon name="checkmark" size={20} color={colors.accent} /> : null}
            </Pressable>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

/** Makes workouts open already listening. Only asks for the microphone here, and never listens. */
export function HandsFreeChoice() {
  const on = useStore((st) => st.handsFree);
  const text = useSignInText();
  const [asking, setAsking] = useState(false);
  const [refused, setRefused] = useState(false);
  if (!voiceAvailable) return null;
  const change = async () => {
    if (asking) return;
    setRefused(false);
    if (on) return useStore.setState({ handsFree: false });
    setAsking(true);
    const allowed = await askForMic();
    setAsking(false);
    if (allowed) useStore.setState({ handsFree: true });
    else setRefused(true);
  };
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Hands-free workouts"
      aria-checked={on}
      aria-busy={asking}
      onPress={() => void change()}
      style={({ pressed }) => [s.hands, pressed && { opacity: 0.75 }]}
    >
      <Icon name="headset" size={22} color={colors.accent} />
      <View style={{ flex: 1 }}>
        <Text style={s.handsTitle}>Hands-free workouts</Text>
        <Text style={[s.handsText, refused && { color: colors.danger }]} accessibilityLiveRegion="polite">
          {refused ? text.micRefused : text.handsFree}
        </Text>
      </View>
      {asking ? (
        <ActivityIndicator color={colors.accent} style={{ width: 48 }} />
      ) : (
        <View style={[s.track, on && { backgroundColor: colors.accent, borderColor: colors.accent }]}>
          <View style={[s.knob, on && { alignSelf: "flex-end", backgroundColor: colors.onAccent }]} />
        </View>
      )}
    </Pressable>
  );
}

/** True while the phone's keyboard covers part of the page. Browsers don't say. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const subs = [Keyboard.addListener("keyboardDidShow", () => setOpen(true)), Keyboard.addListener("keyboardDidHide", () => setOpen(false))];
    return () => subs.forEach((sub) => sub.remove());
  }, []);
  return open;
}

export function SignInFrame({ children, greet = false, onClose }: {
  children: ReactNode;
  /** Shows the greeting above the form on a phone. On a laptop it's always beside the form. */
  greet?: boolean;
  onClose?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const layout = useLayout();
  const split = layout === "medium" || layout === "wide";
  const typing = useKeyboardOpen();
  const language = useStore((st) => st.language) ?? "en";
  const [choosing, setChoosing] = useState(false);

  const onDark = !split && !typing;
  const top = (
    <View style={[s.top, { top: insets.top + space.sm }]}>
      {onClose ? <IconButton name="close" label="Close" size={26} color={onDark ? scene.text : colors.text} onPress={onClose} /> : <View />}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Language: ${GREETINGS.find((g) => g.lang === language)!.english}`}
        onPress={() => setChoosing(true)}
        style={({ pressed }) => [s.languageButton, onDark && s.languageOnDark, pressed && { opacity: 0.75 }]}
      >
        <Icon name="language" size={18} color={onDark ? scene.text : colors.text} />
        <Text style={[s.languageButtonText, onDark && { color: scene.text }]}>{GREETINGS.find((g) => g.lang === language)!.name}</Text>
      </Pressable>
    </View>
  );

  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={s.page}>
      {split ? (
        <View style={s.half}>
          <Gym fadeTo={scene.bg} fadeTop />
          <View style={s.halfText}>
            <Greeting onPicture />
          </View>
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[{ flexGrow: 1, paddingBottom: insets.bottom + space.xl }, split && s.formHalf]}
        >
          {split ? null : typing ? <View style={{ height: insets.top + 60 }} /> : <Gym fadeTo={colors.bg} />}
          <View style={[s.form, split && s.formOnLaptop]}>
            {greet && !split ? <Greeting /> : null}
            {children}
          </View>
        </ScrollView>
        {top}
      </View>
      {choosing ? <LanguageList onClose={() => setChoosing(false)} /> : null}
    </KeyboardAvoidingView>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, flexDirection: "row", backgroundColor: colors.bg },
  half: { flex: 1, backgroundColor: scene.bg, justifyContent: "center", overflow: "hidden" },
  halfText: { paddingHorizontal: space.xxl + space.lg, paddingTop: space.lg, maxWidth: 620 },
  formHalf: { justifyContent: "center", alignItems: "center", paddingTop: 80 },
  form: { flexGrow: 1, paddingHorizontal: space.xl, paddingTop: space.sm },
  formOnLaptop: { flexGrow: 0, width: "100%", maxWidth: 400 + space.xl * 2 },
  top: { position: "absolute", left: space.md, right: space.md, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  languageButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: 44,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  languageOnDark: { backgroundColor: scene.glass, borderColor: scene.line },
  languageButtonText: { color: colors.text, fontSize: 15, lineHeight: 24, fontWeight: "600" },
  over: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 20, alignItems: "center", justifyContent: "center", padding: space.xl },
  list: {
    width: "100%",
    maxWidth: 360,
    maxHeight: "86%",
    padding: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  language: { flexDirection: "row", alignItems: "center", minHeight: 52, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.sm },
  languageName: { color: colors.text, fontSize: 17, lineHeight: 26, fontWeight: "600" },
  name: { position: "absolute", left: 0, right: 0, flexDirection: "row", justifyContent: "center" },
  letters: { color: scene.text, fontWeight: "800" },
  dot: { position: "absolute", backgroundColor: scene.ball },
  /** Tall enough for the longest greeting, so the form below never moves. */
  greeting: { minHeight: 162, gap: space.xs },
  hello: { color: colors.text, fontSize: 34, lineHeight: 52, fontWeight: "800" },
  lead: { color: colors.textMuted, fontSize: 16, lineHeight: 26 },
  hands: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    marginTop: space.lg,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  handsTitle: { color: colors.text, fontSize: 15, fontWeight: "700", lineHeight: 21 },
  handsText: { color: colors.textMuted, fontSize: 13, lineHeight: 21 },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3, borderWidth: 1, borderColor: colors.textFaint, justifyContent: "center" },
  knob: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.textMuted },
}));
