/**
 * The mic at the bottom of a workout. Tap, say the set, tap again. The set is
 * filled in and ticked, and a card shows what Inko heard, with Undo next to it.
 */
import type { CommandErrorCode, Question } from "@inko/shared";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Platform, Pressable, View } from "react-native";
import { create } from "zustand";
import { formatClock } from "../lib/format";
import { buzz, useNow } from "../lib/platform";
import { useClipRecorder } from "../lib/useClipRecorder";
import { applyVoice, undoVoice, voiceContext, type VoiceEntry, type VoiceResult } from "../lib/voice";
import { sendClip } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Button, Icon, IconButton, type IconName } from "./ui";

/** Kept outside the screen so Undo still works after shrinking the workout. */
const useVoiceHistory = create<{ entries: VoiceEntry[] }>(() => ({ entries: [] }));

const PROBLEMS: Record<CommandErrorCode | "offline", string> = {
  bad_request: "That recording couldn't be read. Try again.",
  no_speech: "सुनाई नहीं दिया। फिर से बोलो।",
  too_long: "Too long. Say one set at a time.",
  not_understood: "समझ नहीं आया। दूसरे तरीके से बोलो।",
  sarvam_busy: "Inko is slow right now. Your clip is kept.",
  voice_unavailable: "Voice isn't working right now. Enter the set by hand.",
  offline: "Can't reach Inko. Your clip is kept.",
};
/** Problems where sending the same clip again can help. */
const CAN_RETRY = new Set<string>(["sarvam_busy", "offline"]);

const QUESTIONS: Record<Question, string> = {
  off_topic: "मैं workout ट्रैक करता हूँ। Set बताओ।",
  unclear: "समझ नहीं आया। दूसरे तरीके से बोलो।",
  which_exercise: "Which exercise? Say the whole set again.",
  how_many: "How many? Say the whole set again.",
  check_number: "That number doesn't look right. Say the whole set again.",
};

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
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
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
    const before = useStore.getState().active;
    if (before?.id !== workoutId) return;
    setNote(null);
    setThinking(true);
    const reply = await sendClip(uri, voiceContext(before, useVoiceHistory.getState().entries));
    if (!mounted.current) return;
    setThinking(false);

    if (!reply.ok) {
      buzz("warning");
      const retry = CAN_RETRY.has(reply.code) ? { uri, workoutId } : undefined;
      setNote({ text: PROBLEMS[reply.code] ?? PROBLEMS.not_understood, tone: "bad", heard: reply.transcript, retry });
      return;
    }
    const { transcript, actions, question } = reply.result;
    if (question) {
      buzz("warning");
      setNote({ text: QUESTIONS[question], tone: "ask", heard: transcript });
      return;
    }
    // Read the workout again: the person may have edited it while waiting.
    const { active, profile } = useStore.getState();
    if (active?.id !== workoutId) return;
    finish(applyVoice(active, useVoiceHistory.getState().entries, actions, profile), transcript);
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

  const undo = () => {
    const { active } = useStore.getState();
    if (active) finish(undoVoice(active, useVoiceHistory.getState().entries));
  };

  const recording = recorder.state === "recording";
  const waiting = thinking || recorder.state === "opening" || recorder.state === "closing";
  const press = () => {
    buzz("tap");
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
          <IconButton name="close" label="Close message" onPress={() => setNote(null)} />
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
            <Text style={s.micText}>{thinking ? "समझ रहा हूँ…" : waiting ? "Wait…" : "Tap and speak"}</Text>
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
  noteText: { color: colors.text, fontSize: 15, fontWeight: "600", lineHeight: 21 },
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
