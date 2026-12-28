/**
 * "Ask Inko": one pop-up in the middle of the screen with the answer and the workouts it
 * comes from. The website's search bar and the card on Progress only open it, so an answer
 * looks and works the same from everywhere. `AskHost` is in the root layout.
 */
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, BackHandler, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { create } from "zustand";
import { ASK_PROBLEMS, respond, soundsLikeAQuestion, suggestions, WHAT_TO_ASK, type Suggestion } from "../lib/ask";
import { lookUp, type AskData, type Details, type Found, type Row } from "../lib/askAnswer";
import { markSteps } from "../lib/demoMode";
import { isCustom } from "../lib/exercises";
import { buzz } from "../lib/platform";
import { hush, say, unlockSpeaker } from "../lib/speak";
import { useClipRecorder } from "../lib/useClipRecorder";
import { sendQuestion, voiceAvailable, type Words } from "../lib/voiceApi";
import { canReplyIn, replyLanguage, VOICE_TEXT } from "../lib/voiceText";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";
import { BarChart, LineChart } from "./charts";
import { EquipmentIcon } from "./EquipmentIcon";
import { Text, TextInput } from "./Text";
import { Icon, IconButton } from "./ui";
import { Section } from "./web/Grid";

/** Names Saaras should expect. It takes 50, and the server adds common ones after these. */
const MOST_HINTS = 20;

interface AskState {
  open: boolean;
  /** Turn the mic on as soon as the pop-up opens. */
  listen: boolean;
  busy: boolean;
  asked: string;
  found: Found | null;
}
const CLOSED: AskState = { open: false, listen: false, busy: false, asked: "", found: null };
const useAsk = create<AskState>(() => CLOSED);
const set = (part: Partial<AskState>) => useAsk.setState(part);

/** Goes up with every question, so a slow answer never replaces a newer one or opens a closed pop-up. */
let latest = 0;
/** The workout's mic uses the same voice, so we stop only what was said here. */
let spoke = false;
function quiet() {
  if (spoke) hush();
  spoke = false;
}

function readData(): AskData {
  const { workouts, active, profile } = useStore.getState();
  return { workouts, active, weeklyGoal: profile.weeklyGoal, unit: profile.unit };
}
const chosenText = () => {
  const { language } = useStore.getState();
  return VOICE_TEXT[canReplyIn(language) ? language : "en"];
};

function close() {
  latest++;
  quiet();
  useAsk.setState(CLOSED);
}

/** An example. Its meaning is known, so it's answered at once and costs nothing. */
function askExample({ label, asks }: Suggestion) {
  latest++;
  quiet();
  const found = lookUp(asks, readData(), chosenText());
  if (found.ok) markSteps(["ask"]);
  set({ open: true, listen: false, busy: false, asked: label, found });
}

/** Inko answers aloud only when spoken to. Someone typing may be in a quiet room. */
async function send(words: Words) {
  const mine = ++latest;
  quiet();
  set({ open: true, listen: false, busy: true, asked: "text" in words ? words.text : "", found: null });
  const { workouts, unit } = readData();
  const done = workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId)).filter((id) => !isCustom(id));
  const got = await sendQuestion(words, unit, [...new Set(done)].slice(0, MOST_HINTS));
  if (mine !== latest) return;
  const asked = got.ok ? got.result.transcript : (got.transcript ?? ("text" in words ? words.text : ""));
  if (!got.ok) {
    buzz("warning");
    set({ busy: false, asked, found: problem(ASK_PROBLEMS[got.code]) });
    return;
  }
  const { language } = useStore.getState();
  const lang = canReplyIn(language) ? language : replyLanguage(got.result.lang, asked);
  const found = respond(got.result, readData(), VOICE_TEXT[lang]);
  buzz(found.ok ? "success" : "warning");
  if (found.ok) markSteps(["ask"]);
  set({ busy: false, asked, found });
  if ("clip" in words && found.speech) {
    spoke = true;
    void say(found.speech, lang);
  }
}
const problem = (message: string): Found => ({ ok: false, message, speech: "", details: null });

/** Whether typed words are worth one of the day's questions. "Squat" alone isn't one yet. */
export const worthAsking = (typed: string) => soundsLikeAQuestion(typed) || /\s/.test(typed.trim());
export const askAvailable = voiceAvailable;
export const askTyped = (text: string) => void send({ text });

/** Examples from the person's own workouts. */
export function useExamples(): Suggestion[] {
  const workouts = useStore((st) => st.workouts);
  const active = useStore((st) => st.active);
  const profile = useStore((st) => st.profile);
  // The search bar is on every page and draws again with each letter.
  return useMemo(() => suggestions({ workouts, active, weeklyGoal: profile.weeklyGoal, unit: profile.unit }, VOICE_TEXT.en), [workouts, active, profile]);
}

/** Opens the pop-up already listening. */
export function AskMic({ large, onStart }: { large?: boolean; onStart?: () => void }) {
  if (!askAvailable) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Ask Inko by voice"
      onPress={() => {
        buzz("tap");
        // A browser lets us speak later only if this happens inside a tap.
        unlockSpeaker();
        latest++;
        quiet();
        onStart?.();
        set({ ...CLOSED, open: true, listen: true });
      }}
      hitSlop={large ? 0 : 6}
      style={({ pressed }) => [s.mic, large && s.micLarge, pressed && { opacity: 0.75 }]}
    >
      <Icon name="mic" size={large ? 20 : 17} color={colors.onAccent} />
    </Pressable>
  );
}

/** Rows to tap. They teach what can be asked. */
export function Examples({ title, onPick, skip }: { title?: string; onPick?: () => void; skip?: string }) {
  const examples = useExamples().filter((q) => q.label !== skip);
  if (examples.length === 0) return null;
  return (
    <View>
      {title ? <Text style={[font.small, s.examplesTitle]}>{title}</Text> : null}
      {examples.map((q) => (
        <Pressable
          key={q.label}
          accessibilityRole="button"
          onPress={() => {
            onPick?.();
            askExample(q);
          }}
          style={({ pressed }) => [s.example, pressed && { opacity: 0.6 }]}
        >
          <Icon name="chatbubble-ellipses-outline" size={18} color={colors.accent} />
          <Text style={[font.body, { flex: 1 }]}>{q.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** A box to type a question in. `mic` is the button beside it. */
function QuestionBox({ placeholder, mic }: { placeholder: string; mic: React.ReactNode }) {
  const [typed, setTyped] = useState("");
  const submit = () => {
    const text = typed.trim();
    if (!text) return;
    if (!worthAsking(text)) {
      latest++;
      return set({ open: true, busy: false, asked: text, found: problem(WHAT_TO_ASK) });
    }
    setTyped("");
    void send({ text });
  };
  return (
    <View style={s.box}>
      <TextInput
        value={typed}
        onChangeText={setTyped}
        onSubmitEditing={submit}
        returnKeyType="send"
        accessibilityLabel="Ask about your past workouts"
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        style={s.input}
      />
      {typed.trim() ? <IconButton name="arrow-up" label="Ask" onPress={submit} /> : null}
      {mic}
    </View>
  );
}

/** The card on Progress, where people already wonder how they're doing. */
export function AskCard() {
  return (
    <Section title="Ask Inko about your training">
      {askAvailable ? <QuestionBox placeholder="Type or say a question" mic={<AskMic large />} /> : null}
      {/* "How you're doing" beside it already answers this one. */}
      <Examples skip="How am I doing this week?" />
    </Section>
  );
}

export function AskHost() {
  const open = useAsk((st) => st.open);
  // Opened afresh each time, so closing it also turns the mic off.
  return open ? <AskPopUp /> : null;
}

function AskPopUp() {
  const { listen, busy, asked, found } = useAsk();
  const router = useRouter();
  const recorder = useClipRecorder(
    (clip) => void send({ clip }),
    () => set({ busy: false, found: problem("Inko can't use the microphone. Allow it in your settings, or type your question.") }),
  );
  const listening = recorder.state === "recording";
  const starting = recorder.state === "opening" || recorder.state === "closing";

  // Only for the tap that opened it. Later taps start the mic themselves.
  const started = useRef(false);
  useEffect(() => {
    if (!listen || started.current) return;
    started.current = true;
    void recorder.start();
  }, [listen, recorder]);

  useEffect(() => {
    if (Platform.OS === "web") {
      const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
      window.addEventListener("keydown", onKey);
      return () => window.removeEventListener("keydown", onKey);
    }
    const back = BackHandler.addEventListener("hardwareBackPress", () => (close(), true));
    return () => back.remove();
  }, []);

  const mic = () => {
    buzz("tap");
    unlockSpeaker();
    if (listening) return void recorder.stop();
    latest++;
    quiet(); // Or the mic would record Inko's voice.
    set({ busy: false, asked: "", found: null });
    void recorder.start();
  };
  const go = (href: string) => {
    close();
    router.push(href as never);
  };
  const details = found?.details ?? null;
  const status = listening ? "Listening… tap the button when you're done" : recorder.state === "opening" ? "Starting the microphone…" : busy || recorder.state === "closing" ? "Looking it up…" : null;

  return (
    <View style={s.scrim}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
      <View style={s.popUp} role="dialog" aria-modal aria-label="Ask Inko">
        <View style={s.head}>
          <Text style={[font.small, { flex: 1 }]} numberOfLines={2}>
            {asked ? `“${asked}”` : "Ask Inko"}
          </Text>
          <IconButton name="close" label="Close" onPress={close} />
        </View>
        <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
          <View accessibilityLiveRegion="polite" style={{ gap: space.lg }}>
            {status ? (
              <View style={s.status}>
                {listening ? <Icon name="mic" size={28} color={colors.recording} /> : <ActivityIndicator color={colors.accent} />}
                <Text style={[font.body, { textAlign: "center" }]}>{status}</Text>
              </View>
            ) : details ? (
              <Answer details={details} go={go} />
            ) : (
              <Text style={s.note}>{found?.message ?? "What would you like to know?"}</Text>
            )}
          </View>
          {!status && !details ? <Examples /> : null}
        </ScrollView>
        {askAvailable ? (
          <View style={s.foot}>
            <QuestionBox
              placeholder="Ask something else"
              mic={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={listening ? "Stop and ask" : "Ask Inko by voice"}
                  accessibilityState={{ disabled: starting || busy, busy: starting || busy }}
                  disabled={starting || busy}
                  onPress={mic}
                  style={({ pressed }) => [s.mic, s.micLarge, listening && { backgroundColor: colors.recording }, (pressed || starting || busy) && { opacity: 0.6 }]}
                >
                  <Icon name={listening ? "stop" : "mic"} size={20} color={listening ? colors.onRecording : colors.onAccent} />
                </Pressable>
              }
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** The main number, what it's made of, and the workouts behind it. */
function Answer({ details: d, go }: { details: Details; go: (href: string) => void }) {
  return (
    <>
      <View style={{ gap: 2 }}>
        <Text style={[s.big, d.up && { color: colors.success }]}>{d.big}</Text>
        <Text style={font.small}>{d.small}</Text>
      </View>
      {d.note ? <Text style={s.note}>{d.note}</Text> : null}
      {d.tiles.length > 0 ? (
        <View style={s.tiles}>
          {d.tiles.map((t) => (
            <View key={t.label} style={s.tile}>
              <Text style={font.small}>{t.label}</Text>
              <Text style={s.tileValue}>{t.value}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {d.bars ? (
        <View style={{ gap: space.xs }}>
          <Text style={s.title}>{d.bars.title}</Text>
          {/* A new answer needs a new chart, or it keeps the bar tapped in the last one. */}
          <BarChart key={`${d.big} ${d.small}`} values={d.bars.values} labels={d.bars.labels} start={d.bars.start} height={84} format={d.bars.format} />
        </View>
      ) : null}
      {d.line ? (
        <View style={{ gap: space.xs }}>
          <Text style={s.title}>{d.line.title}</Text>
          <LineChart points={d.line.points} height={96} format={d.line.format} />
        </View>
      ) : null}
      {d.rows.length > 0 ? (
        <View>
          <Text style={s.title}>{d.rowsTitle}</Text>
          {d.rows.map((row, i) => (
            <AnswerRow key={row.key} row={row} first={i === 0} onPress={() => go(row.href)} />
          ))}
        </View>
      ) : null}
      {d.more ? (
        <Pressable accessibilityRole="link" onPress={() => go(d.more!.href)} style={({ pressed }) => [s.more, pressed && { opacity: 0.6 }]}>
          <Text style={s.moreText}>{d.more.label}</Text>
          <Icon name="chevron-forward" size={16} color={colors.accent} />
        </Pressable>
      ) : null}
    </>
  );
}

function AnswerRow({ row, first, onPress }: { row: Row; first: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [s.row, !first && s.line, pressed && { opacity: 0.6 }]}>
      {row.exerciseId ? <EquipmentIcon exerciseId={row.exerciseId} size={36} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={s.rowTitle}>{row.title}</Text>
        <Text style={font.small}>{row.sub}</Text>
      </View>
      {row.value ? <Text style={s.rowValue}>{row.value}</Text> : null}
      <Icon name="chevron-forward" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

const s = themedStyles(() => ({
  mic: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent },
  micLarge: { width: 44, height: 44, borderRadius: 22 },
  examplesTitle: { paddingHorizontal: space.sm, paddingTop: space.sm },
  example: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.sm },
  box: { flexDirection: "row", alignItems: "center", gap: space.xs, paddingLeft: space.md, paddingRight: 2, minHeight: 48, borderRadius: radius.pill, backgroundColor: colors.cardRaised },
  input: { flex: 1, minWidth: 0, height: 48, color: colors.text, fontSize: 15 },
  // Above the pages, the keypad and the guide's tips, and below Inko's own questions (100).
  scrim: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, zIndex: 85, alignItems: "center", justifyContent: "center", padding: space.lg, backgroundColor: colors.scrim },
  popUp: { width: "100%", maxWidth: 520, maxHeight: "88%", borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.card, overflow: "hidden" },
  head: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingLeft: space.xl, paddingRight: space.sm, paddingTop: space.sm },
  body: { paddingHorizontal: space.xl, paddingBottom: space.lg, gap: space.md },
  foot: { paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  status: { minHeight: 140, alignItems: "center", justifyContent: "center", gap: space.md },
  big: { fontSize: 34, lineHeight: 42, fontWeight: "800", letterSpacing: -0.8, color: colors.text, fontVariant: ["tabular-nums"] },
  note: { fontSize: 16, lineHeight: 24, fontWeight: "600", color: colors.text },
  tiles: { flexDirection: "row", flexWrap: "wrap", columnGap: space.xl, rowGap: space.md },
  tile: { gap: 2 },
  tileValue: { fontSize: 18, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  title: { fontSize: 14, fontWeight: "700", color: colors.text },
  row: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowTitle: { fontSize: 15, fontWeight: "600", color: colors.text },
  rowValue: { fontSize: 15, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  more: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.xs, alignSelf: "flex-start" },
  moreText: { fontSize: 15, fontWeight: "700", color: colors.accent },
}));
