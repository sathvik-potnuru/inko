/**
 * The mic at the bottom of a workout. Tap, say the set, tap again. The set is
 * filled in and ticked, a card shows what Inko heard with Undo next to it, and
 * Inko says the result aloud.
 */
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Platform, Pressable, View } from "react-native";
import { create } from "zustand";
import { formatClock } from "../lib/format";
import { buzz, useNow } from "../lib/platform";
import { hush, say, unlockSpeaker } from "../lib/speak";
import { useClipRecorder } from "../lib/useClipRecorder";
import { applyVoice, undoVoice, voiceContext, type VoiceEntry, type VoiceResult } from "../lib/voice";
import { replyLanguage, VOICE_TEXT, type ReplyLang } from "../lib/voiceText";
import { sendClip } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Button, Icon, IconButton, type IconName } from "./ui";

/**
 * Kept outside the screen so Undo still works after shrinking the workout.
 * `lang` is the language of the last reply, or null before the first one. It's
 * used for messages before the next words are known, and for sentences that could
 * be in any language.
 */
const useVoiceHistory = create<{ entries: VoiceEntry[]; lang: ReplyLang | null }>(() => ({ entries: [], lang: null }));

/** Problems where sending the same clip again can help. */
const CAN_RETRY = new Set<string>(["sarvam_busy", "offline", "login_required"]);
/** Problems that would stop the voice too, so Inko only shows them. */
const CANNOT_SPEAK = new Set<string>(["sarvam_busy", "offline", "voice_unavailable", "login_required", "daily_limit"]);

interface Note {
  text: string;
  tone: "good" | "ask" | "bad";
  heard?: string;
  undo?: boolean;
  retry?: { uri: string; workoutId: string };
}

/** Long enough to read. Questions and problems stay until the next tap. */
const GOOD_NOTE_MS = 8000;

/**
 * @param example a set to say, shown on the button so people know what to try
 * @param listenNow starts recording as soon as the screen opens (Home's mic button)
 */
export function VoiceBar({ example, listenNow = false }: { example?: string; listenNow?: boolean }) {
  const [note, setNote] = useState<Note | null>(null);
  const [thinking, setThinking] = useState(false);
  const lang = useVoiceHistory((st) => st.lang) ?? "en";
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      hush();
    };
  }, []);

  useEffect(() => {
    if (note?.tone !== "good") return;
    const timer = setTimeout(() => setNote(null), GOOD_NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);

  /** Saves a change, or shows why nothing changed. */
  const finish = (result: VoiceResult, heard?: string) => {
    if (!result.ok) {
      buzz("warning");
      setNote({ text: result.message, tone: "bad", heard });
      return;
    }
    const store = useStore.getState();
    store.replaceActive(result.workout);
    useVoiceHistory.setState({ entries: result.history });
    if (result.restSeconds > 0) store.startRest(result.restSeconds);
    buzz(result.asking ? "warning" : "success");
    setNote({ text: result.message, tone: result.asking ? "ask" : "good", heard, undo: result.canUndo });
  };

  const send = async (uri: string, workoutId: string) => {
    const { active: before, doubleCheck } = useStore.getState();
    if (before?.id !== workoutId) return;
    setNote(null);
    setThinking(true);
    const reply = await sendClip(uri, voiceContext(before, useVoiceHistory.getState().entries), doubleCheck);
    if (!mounted.current) return;
    setThinking(false);

    const { transcript: words, lang: detected = null } = reply.ok ? reply.result : { transcript: reply.transcript };
    if (words) useVoiceHistory.setState((st) => ({ lang: replyLanguage(detected, words, st.lang) }));
    const spoken = useVoiceHistory.getState().lang ?? "en";
    const text = VOICE_TEXT[spoken];

    if (!reply.ok) {
      buzz("warning");
      const retry = CAN_RETRY.has(reply.code) ? { uri, workoutId } : undefined;
      const problem = text.problems[reply.code] ?? text.problems.not_understood;
      setNote({ text: problem, tone: "bad", heard: reply.transcript, retry });
      if (!CANNOT_SPEAK.has(reply.code)) void say(problem, spoken);
      return;
    }
    const { transcript, actions, question } = reply.result;
    if (question) {
      buzz("warning");
      setNote({ text: text.questions[question], tone: "ask", heard: transcript });
      void say(text.questions[question], spoken);
      return;
    }
    // Read the workout again: the person may have edited it while waiting.
    const { active, profile } = useStore.getState();
    if (active?.id !== workoutId) return;
    const result = applyVoice(active, useVoiceHistory.getState().entries, actions, profile, spoken);
    finish(result, transcript);
    void say(result.speech, spoken);
  };

  const recorder = useClipRecorder(
    (uri) => {
      const id = useStore.getState().active?.id;
      if (id) void send(uri, id);
    },
    (text) => setNote({ text, tone: "bad" }),
  );

  const listened = useRef(false);
  useEffect(() => {
    if (!listenNow || listened.current) return;
    listened.current = true;
    void recorder.start();
  }, [listenNow, recorder]);

  /** Silent, because someone who taps Undo is already looking at the screen. */
  const undo = () => {
    hush();
    const { active } = useStore.getState();
    if (active) finish(undoVoice(active, useVoiceHistory.getState().entries, lang));
  };

  const close = () => {
    hush();
    setNote(null);
  };

  const recording = recorder.state === "recording";
  const waiting = thinking || recorder.state === "opening" || recorder.state === "closing";
  const press = () => {
    buzz("tap");
    unlockSpeaker();
    hush(); // Or the mic would record Inko.
    if (recording) return void recorder.stop();
    setNote(null);
    void recorder.start();
  };

  return (
    <View style={{ gap: space.sm }}>
      {note ? (
        <View style={[s.note, { borderColor: noteColor(note.tone) }]} accessibilityLiveRegion="polite">
          <Icon name={NOTE_ICON[note.tone]} size={22} color={noteColor(note.tone)} />
          <View style={{ flex: 1, gap: 2 }}>
            {note.heard ? <Text style={font.small}>“{note.heard}”</Text> : null}
            <Text style={s.noteText}>{note.text}</Text>
          </View>
          {note.undo ? <Button label="Undo" small onPress={undo} /> : null}
          {note.retry ? <Button label="Retry" small onPress={() => void send(note.retry!.uri, note.retry!.workoutId)} /> : null}
          <IconButton name="close" label="Close message" onPress={close} />
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={recording ? "Stop and send" : "Speak a set"}
        accessibilityState={{ disabled: waiting, busy: waiting }}
        disabled={waiting}
        onPress={press}
        style={({ pressed }) => [s.mic, recording && s.micOn, (pressed || waiting) && { opacity: 0.75 }]}
      >
        {waiting ? (
          <ActivityIndicator color={colors.onAccent} />
        ) : (
          <Icon name={recording ? "stop" : "mic"} size={24} color={recording ? colors.onRecording : colors.onAccent} />
        )}
        {recording ? (
          <Listening startedAt={recorder.startedAt} />
        ) : (
          <View style={s.micLabel}>
            <Text style={s.micText}>{thinking ? VOICE_TEXT[lang].thinking : waiting ? "Wait…" : "Tap and speak"}</Text>
            {example && !waiting ? (
              <Text style={s.micExample} numberOfLines={1}>
                “{example}”
              </Text>
            ) : null}
          </View>
        )}
      </Pressable>
    </View>
  );
}

function Listening({ startedAt }: { startedAt: number }) {
  const now = useNow(250);
  const seconds = Math.max(0, Math.floor((now - startedAt) / 1000));
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const native = Platform.OS !== "web";
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 600, useNativeDriver: native }),
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <>
      <View style={s.micLabel}>
        <Text style={[s.micText, { color: colors.onRecording }]}>Speak now…</Text>
        <Text style={[s.micExample, { color: colors.onRecording }]}>Tap to stop</Text>
      </View>
      <Animated.View style={[s.liveDot, { opacity: pulse }]} />
      <Text style={s.liveTime}>{formatClock(seconds)}</Text>
    </>
  );
}

const NOTE_ICON: Record<Note["tone"], IconName> = { good: "checkmark-circle", ask: "help-circle", bad: "alert-circle" };
const noteColor = (tone: Note["tone"]) => ({ good: colors.success, ask: colors.warmup, bad: colors.danger })[tone];

const s = themedStyles(() => ({
  note: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    backgroundColor: colors.cardRaised,
  },
  noteText: { color: colors.text, fontSize: 15, fontWeight: "600", lineHeight: 23 },
  mic: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.md,
    minHeight: 62,
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  micOn: { backgroundColor: colors.recording },
  micLabel: { flexShrink: 1 },
  micExample: { color: colors.onAccent, opacity: 0.8, fontSize: 13, fontWeight: "500", marginTop: 1 },
  liveDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.onRecording, marginLeft: space.sm },
  liveTime: { minWidth: 40, color: colors.onRecording, fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
  micText: { color: colors.onAccent, fontSize: 17, fontWeight: "800" },
}));
