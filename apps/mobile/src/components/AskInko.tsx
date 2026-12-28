/**
 * "Ask Inko": the example questions, the mic and the answer. The website's search bar and
 * the card on Progress are made of these same parts, so they always answer alike.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { ASK_PROBLEMS, lookUp, respond, soundsLikeAQuestion, suggestions, WHAT_TO_ASK, type AskData, type Suggestion } from "../lib/ask";
import { isCustom } from "../lib/exercises";
import { markSteps } from "../lib/demoMode";
import { buzz } from "../lib/platform";
import { hush, say, unlockSpeaker } from "../lib/speak";
import { useClipRecorder } from "../lib/useClipRecorder";
import { sendQuestion, voiceAvailable, type Words } from "../lib/voiceApi";
import { canReplyIn, replyLanguage, VOICE_TEXT } from "../lib/voiceText";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";
import { Text, TextInput } from "./Text";
import { Icon, IconButton } from "./ui";
import { Section } from "./web/Grid";

/** Names Saaras should expect. It takes 50, and the server adds common ones after these. */
const MOST_HINTS = 20;

interface Shown {
  ok: boolean;
  message: string;
  asked: string;
}

function readData(): AskData {
  const { workouts, active, profile } = useStore.getState();
  return { workouts, active, weeklyGoal: profile.weeklyGoal, unit: profile.unit };
}

/** One place to ask: what was asked last, its answer, and the ways to ask again. */
export function useAsk() {
  const language = useStore((st) => st.language);
  const workouts = useStore((st) => st.workouts);
  const active = useStore((st) => st.active);
  const profile = useStore((st) => st.profile);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [reply, setReply] = useState<Shown | null>(null);
  /** Goes up with every question, so a slow answer never replaces a newer one. */
  const latest = useRef(0);
  const spoke = useRef(false);
  const quiet = () => {
    // The workout's mic uses the same voice, so stop only what was said here.
    if (spoke.current) hush();
    spoke.current = false;
  };
  useEffect(
    () => () => {
      latest.current++;
      quiet();
    },
    [],
  );

  const examples = useMemo(
    () => suggestions({ workouts, active, weeklyGoal: profile.weeklyGoal, unit: profile.unit }, VOICE_TEXT[canReplyIn(language) ? language : "en"]),
    [workouts, active, profile, language],
  );

  const clear = () => {
    latest.current++;
    quiet();
    setBusy(false);
    setReply(null);
  };

  /** An example. Its meaning is known, so it's answered at once and costs nothing. */
  const tap = ({ label, asks }: Suggestion) => {
    clear();
    const { ok, message } = lookUp(asks, readData(), VOICE_TEXT[canReplyIn(language) ? language : "en"]);
    if (ok) markSteps(["ask"]);
    setReply({ ok, message, asked: label });
  };

  /** Inko answers aloud only when spoken to. Someone typing may be in a quiet room. */
  const send = async (words: Words) => {
    clear();
    const mine = latest.current;
    setBusy(true);
    const data = readData();
    const done = data.workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId)).filter((id) => !isCustom(id));
    const got = await sendQuestion(words, data.unit, [...new Set(done)].slice(0, MOST_HINTS));
    if (mine !== latest.current) return;
    setBusy(false);
    const asked = got.ok ? got.result.transcript : (got.transcript ?? ("text" in words ? words.text : ""));
    if (!got.ok) {
      buzz("warning");
      setReply({ ok: false, message: ASK_PROBLEMS[got.code], asked });
      return;
    }
    const picked = useStore.getState().language;
    const lang = canReplyIn(picked) ? picked : replyLanguage(got.result.lang, asked);
    const { ok, message, speech } = respond(got.result, readData(), VOICE_TEXT[lang]);
    buzz(ok ? "success" : "warning");
    if (ok) markSteps(["ask"]);
    setReply({ ok, message, asked });
    if ("clip" in words && speech) {
      spoke.current = true;
      void say(speech, lang);
    }
  };

  const fail = (message: string) => setReply({ ok: false, message, asked: "" });
  return { available: voiceAvailable, busy, listening, setListening, reply, examples, tap, send, clear, fail };
}

export type Ask = ReturnType<typeof useAsk>;

/** Tap, ask, tap again. Leaving the page turns the mic off. */
export function AskMic({ ask, large, onStart }: { ask: Ask; large?: boolean; onStart?: () => void }) {
  const { setListening } = ask;
  const recorder = useClipRecorder(
    (clip) => void ask.send({ clip }),
    () => ask.fail("Inko can't use the microphone. Allow it in your settings, or type your question."),
  );
  const recording = recorder.state === "recording";
  const waiting = ask.busy || recorder.state === "opening" || recorder.state === "closing";
  useEffect(() => {
    setListening(recording);
    return () => setListening(false);
  }, [recording, setListening]);
  if (!ask.available) return null;

  const press = () => {
    buzz("tap");
    unlockSpeaker();
    if (recording) return void recorder.stop();
    ask.clear(); // Also stops Inko's voice, or the mic would record it.
    onStart?.();
    void recorder.start();
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={recording ? "Stop and ask" : "Ask Inko by voice"}
      accessibilityState={{ disabled: waiting, busy: waiting }}
      disabled={waiting}
      onPress={press}
      hitSlop={large ? 0 : 6}
      style={({ pressed }) => [s.mic, large && s.micLarge, recording && { backgroundColor: colors.recording }, (pressed || waiting) && { opacity: 0.75 }]}
    >
      {waiting ? (
        <ActivityIndicator size="small" color={colors.onAccent} />
      ) : (
        <Icon name={recording ? "stop" : "mic"} size={large ? 20 : 17} color={recording ? colors.onRecording : colors.onAccent} />
      )}
    </Pressable>
  );
}

/** What's happening now, or the answer with the question above it. */
export function Reply({ ask }: { ask: Ask }) {
  const { reply } = ask;
  const status = ask.listening ? "Speak now, then tap again." : ask.busy ? "Looking it up…" : null;
  return (
    <View style={s.reply} accessibilityLiveRegion="polite">
      {status ? (
        <Text style={font.small}>{status}</Text>
      ) : reply ? (
        <>
          <View style={{ flex: 1, gap: 2 }}>
            {reply.asked ? <Text style={font.small}>“{reply.asked}”</Text> : null}
            <Text style={s.answer}>{reply.message}</Text>
          </View>
          <IconButton name="close" label="Close answer" onPress={ask.clear} />
        </>
      ) : null}
    </View>
  );
}

/** Rows to tap. They teach what can be asked. */
export function Examples({ ask, title = "Ask Inko" }: { ask: Ask; title?: string | null }) {
  if (ask.examples.length === 0) return null;
  return (
    <View>
      {title ? <Text style={[font.small, s.examplesTitle]}>{title}</Text> : null}
      {ask.examples.map((q) => (
        <Pressable key={q.label} accessibilityRole="button" onPress={() => ask.tap(q)} style={({ pressed }) => [s.example, pressed && { opacity: 0.6 }]}>
          <Icon name="chatbubble-ellipses-outline" size={18} color={colors.accent} />
          <Text style={[font.body, { flex: 1 }]}>{q.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** The card on Progress, where people already wonder how they're doing. */
export function AskCard() {
  const ask = useAsk();
  const [typed, setTyped] = useState("");
  // "How you're doing" beside it already answers the first example.
  const shown = { ...ask, examples: ask.examples.filter((q) => q.asks !== "week") };
  const submit = () => {
    const text = typed.trim();
    if (!text) return;
    // One word, such as "squat", isn't a question yet, so don't spend one of the day's on it.
    if (!soundsLikeAQuestion(text) && !/\s/.test(text)) return ask.fail(WHAT_TO_ASK);
    setTyped("");
    void ask.send({ text });
  };
  return (
    <Section title="Ask Inko about your training">
      {ask.available ? (
        <View style={s.box}>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            onSubmitEditing={submit}
            returnKeyType="send"
            accessibilityLabel="Ask about your past workouts"
            placeholder="Type or say a question"
            placeholderTextColor={colors.textMuted}
            style={s.input}
          />
          <AskMic ask={ask} large />
        </View>
      ) : null}
      {ask.reply || ask.busy || ask.listening ? <Reply ask={ask} /> : null}
      <Examples ask={shown} title={null} />
    </Section>
  );
}

const s = themedStyles(() => ({
  mic: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent },
  micLarge: { width: 44, height: 44, borderRadius: 22 },
  reply: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 44, paddingVertical: space.sm },
  answer: { color: colors.text, fontSize: 16, fontWeight: "600", lineHeight: 24 },
  examplesTitle: { paddingHorizontal: space.sm, paddingTop: space.sm },
  example: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.sm },
  box: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingLeft: space.md, paddingRight: 2, minHeight: 48, borderRadius: radius.pill, backgroundColor: colors.cardRaised },
  input: { flex: 1, minWidth: 0, height: 48, color: colors.text, fontSize: 15 },
}));
