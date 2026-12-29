/**
 * The mic at the bottom of a workout. Tap and say the set. The mic turns off when
 * the person stops talking, or with a second tap. The set is filled in and ticked, a
 * card shows what Inko heard with Undo next to it, and Inko says the result aloud.
 * When Inko asks something, the mic opens again by itself for the answer.
 *
 * With hands-free on, Inko listens again by itself after each reply and knows
 * when the person has finished, so it works through earphones with no taps.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { ActivityIndicator, Animated, AppState, Platform, Pressable, View } from "react-native";
import type { Question } from "@inko/shared";
import { create } from "zustand";
import { markSteps, setMic, useDemo } from "../lib/demoMode";
import { exerciseById } from "../lib/exercises";
import { formatClock } from "../lib/format";
import { guideRef } from "../lib/guideTargets";
import { buzz, useNow } from "../lib/platform";
import { hush, say, unlockSpeaker } from "../lib/speak";
import { useClipRecorder } from "../lib/useClipRecorder";
import { injuriesMentioned } from "../lib/injuries";
import { applyControl } from "../lib/voiceControl";
import { answer, summary } from "../lib/history";
import { applyVoice, repeatLast, spokenAreas, undoVoice, voiceCaution, voiceContext, wantsToStop, type VoiceEntry, type VoiceResult } from "../lib/voice";
import { canReplyIn, replyLanguage, VOICE_TEXT, type ReplyLang } from "../lib/voiceText";
import { sendClip } from "../lib/voiceApi";
import { pageAfterChange, setCounts, type SetCounts } from "../lib/workoutPages";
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

/** Hands-free can't go on after these, and trying would waste the day's limit. */
const ENDS_HANDS_FREE = new Set<string>(["voice_unavailable", "login_required", "daily_limit", "offline"]);
/** After this many clips in a row that weren't a set, it's probably other people talking. */
const MAX_MISSES = 4;
/** Inko opens the mic for an answer this often in a row. After that it waits for a tap, or a noisy room could go on for ever. */
const MAX_ANSWERS = 3;
/** Questions from the server that the next sentence answers. */
const WANTS_ANSWER = new Set<Question>(["unclear", "which_exercise", "how_many", "check_number"]);
/** If the phone never says a reply ended, listen again anyway. */
const LONGEST_REPLY_MS = 20_000;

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
 * How long an exercise name by itself is still the answer to "which exercise was it?".
 * Later than this it's more likely a new set, which must not replace the last one.
 */
const ANSWER_WITHIN_MS = 60_000;

/**
 * @param example a set to say, shown on the button so people know what to try
 * @param openExerciseId the exercise on the screen, or null. A set with no exercise name goes to it
 * @param resting the rest timer, shown beside the mic while it runs
 * @param onGo shows the next or previous exercise, for "next exercise". Returns its name, or null if there is none
 * @param listenNow starts as soon as the screen opens: one recording (Home's mic button) or hands-free
 * @param onHandsFree told whenever hands-free turns on or off, by hand or by itself
 */
export function VoiceBar({
  example,
  openExerciseId,
  onGo,
  listenNow = null,
  resting,
  onHandsFree,
}: {
  example?: string;
  openExerciseId: string | null;
  onGo: (to: "next" | "previous") => string | null;
  listenNow?: "once" | "hands_free" | null;
  resting?: ReactNode;
  onHandsFree?: (on: boolean) => void;
}) {
  const [note, setNote] = useState<Note | null>(null);
  const [thinking, setThinking] = useState(false);
  const [talking, setTalking] = useState(false);
  const [handsFree, setHandsFree] = useState(false);
  useEffect(() => onHandsFree?.(handsFree), [handsFree, onHandsFree]);
  const misses = useRef(0);
  /** Inko asked something, so the mic opens for the answer once Inko is quiet. */
  const [expecting, setExpecting] = useState(false);
  /** The mic is open for an answer, not for a new set. */
  const [answering, setAnswering] = useState(false);
  const answers = useRef(0);
  const expectAnswer = () => {
    if (handsFree || ++answers.current <= MAX_ANSWERS) setExpecting(true);
  };
  const dropAnswer = () => {
    answers.current = 0;
    setExpecting(false);
    setAnswering(false);
  };
  /** When Inko asked which exercise it was, or 0. The next sentence may be just a name. */
  const askedExerciseAt = useRef(0);
  /** True while hands-free, not a tap, is what opens the mic. */
  const byItself = useRef(false);
  const heard = useVoiceHistory((st) => st.lang);
  const chosen = useStore((st) => st.language);
  const lang = canReplyIn(chosen) ? chosen : (heard ?? "en");
  const mounted = useRef(true);
  /** The page at the moment the clip is sent: people may swipe while they talk. */
  const openNow = useRef(openExerciseId);
  openNow.current = openExerciseId;
  /** The same counts the screen keeps, to know when it turns the page by itself. */
  const counts = useRef<SetCounts | null>(null);
  const exercises = useStore((st) => st.active?.exercises);
  useEffect(() => {
    counts.current = setCounts(exercises ?? [], counts.current);
  }, [exercises]);
  const goNow = useRef(onGo);
  goNow.current = onGo;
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

  /** Says it aloud. Hands-free waits for the end, or Inko would hear itself. */
  const speak = async (text: string, spoken: ReplyLang) => {
    setTalking(true);
    await Promise.race([say(text, spoken), new Promise((resolve) => setTimeout(resolve, LONGEST_REPLY_MS))]);
    if (mounted.current) setTalking(false);
  };

  /** Counts clips that weren't a set. Returns true if hands-free gave up. */
  const missed = (spoken: ReplyLang): boolean => {
    if (!handsFree || ++misses.current < MAX_MISSES) return false;
    setHandsFree(false);
    setNote({ text: VOICE_TEXT[spoken].tooNoisy, tone: "bad" });
    void speak(VOICE_TEXT[spoken].tooNoisy, spoken);
    return true;
  };

  /** Saves a change, or shows why nothing changed. */
  const finish = (result: VoiceResult, heard?: string, caution?: string | null) => {
    if (!result.ok) {
      buzz("warning");
      setNote({ text: result.message, tone: "bad", heard });
      return;
    }
    const store = useStore.getState();
    store.replaceActive(result.workout);
    useVoiceHistory.setState({ entries: result.history });
    if (result.weeklyGoal !== undefined) store.updateProfile({ weeklyGoal: result.weeklyGoal });
    if (result.restSeconds > 0) store.startRest(result.restSeconds);
    if (result.asking) expectAnswer();
    else answers.current = 0;
    buzz(result.asking ? "warning" : "success");
    const message = [result.message, caution].filter(Boolean).join(" ");
    setNote({ text: message, tone: result.asking || caution ? "ask" : "good", heard, undo: result.canUndo });
  };

  /** Shows and says an answer that changed nothing. */
  const tell = ({ ok, message, speech = message }: { ok: boolean; message: string; speech?: string }, heard: string, spoken: ReplyLang) => {
    misses.current = 0;
    answers.current = 0;
    buzz(ok ? "success" : "warning");
    setNote({ text: message, tone: ok ? "good" : "bad", heard });
    void speak(speech, spoken);
  };

  const send = async (uri: string, workoutId: string) => {
    const { active: before, doubleCheck, profile: { unit } } = useStore.getState();
    if (before?.id !== workoutId) return;
    setNote(null);
    setExpecting(false);
    setAnswering(false);
    setThinking(true);
    const inWorkout = before.exercises.map((e) => e.exerciseId);
    const askedExercise = Date.now() - askedExerciseAt.current < ANSWER_WITHIN_MS;
    const reply = await sendClip(uri, voiceContext(before, useVoiceHistory.getState().entries, openNow.current, unit, askedExercise), doubleCheck, inWorkout);
    if (!mounted.current) return;
    setThinking(false);

    const { transcript: words = "", lang: detected = null } = reply.ok ? reply.result : { transcript: reply.transcript };
    const picked = useStore.getState().language;
    // The language chosen on the sign-in page wins, if Inko can speak it.
    if (canReplyIn(picked)) useVoiceHistory.setState({ lang: picked });
    else if (words) useVoiceHistory.setState((st) => ({ lang: replyLanguage(detected, words, st.lang) }));
    const spoken = useVoiceHistory.getState().lang ?? "en";
    const text = VOICE_TEXT[spoken];

    if (handsFree && wantsToStop(words)) {
      setHandsFree(false);
      setNote({ text: text.handsFreeOff, tone: "good", heard: words });
      void speak(text.handsFreeOff, spoken);
      return;
    }
    // Works without the server's help: it only knows sets, and calls this off topic.
    const hurt = injuriesMentioned(words);
    const { injuries } = useStore.getState();
    const newlyHurt = hurt.filter((a) => !injuries.includes(a));
    if (newlyHurt.length) useStore.setState({ injuries: [...injuries, ...newlyHurt] });
    if (hurt.length && !(reply.ok && reply.result.actions.length)) {
      misses.current = 0;
      buzz("success");
      const noted = text.injuryNoted(spokenAreas(hurt, spoken));
      setNote({ text: noted, tone: "good", heard: words });
      void speak(noted, spoken);
      return;
    }

    if (!reply.ok) {
      buzz("warning");
      const retry = CAN_RETRY.has(reply.code) ? { uri, workoutId } : undefined;
      const problem = text.problems[reply.code] ?? text.problems.not_understood;
      if (ENDS_HANDS_FREE.has(reply.code)) setHandsFree(false);
      else if (missed(spoken)) return;
      setNote({ text: problem, tone: "bad", heard: reply.transcript, retry });
      // In hands-free, a cough or someone else's talk shouldn't get an answer.
      if (!CANNOT_SPEAK.has(reply.code) && !(handsFree && reply.code === "no_speech")) void speak(problem, spoken);
      return;
    }
    const { transcript, actions, question, control, hint } = reply.result;
    // Someone else's talk in hands-free isn't an answer, so Inko goes on waiting then.
    if (question !== "off_topic") askedExerciseAt.current = 0;
    if (control) {
      const store = useStore.getState();
      if (store.active?.id !== workoutId) return;
      if (control.type === "ask") {
        markSteps(["ask"]);
        tell(answer(control, store.workouts, store.active, openNow.current, store.profile.unit, text), transcript, spoken);
        return;
      }
      if (control.type === "repeat") {
        misses.current = 0;
        const again = repeatLast(store.active, useVoiceHistory.getState().entries, openNow.current, store.profile, spoken);
        finish(again, transcript);
        void speak(again.speech, spoken);
        return;
      }
      const row = store.active.exercises.find((e) => e.exerciseId === openNow.current);
      const usual = row?.restSeconds || store.profile.defaultRestSeconds;
      const done = applyControl(control, { ...store, usualSeconds: usual, now: Date.now(), go: (to) => goNow.current(to) }, text);
      tell(done, transcript, spoken);
      return;
    }
    if (hint === "rest") {
      // They were talking to Inko, so hands-free doesn't count it as noise.
      misses.current = 0;
      buzz("warning");
      setNote({ text: text.restHelp, tone: "ask", heard: transcript });
      void speak(text.restHelp, spoken);
      return;
    }
    if (hint === "exercise") {
      misses.current = 0;
      askedExerciseAt.current = Date.now();
      expectAnswer();
      buzz("warning");
      setNote({ text: text.rightExercise, tone: "ask", heard: transcript, undo: true });
      void speak(text.rightExercise, spoken);
      return;
    }
    if (question) {
      if (missed(spoken)) return;
      buzz("warning");
      setNote({ text: text.questions[question], tone: "ask", heard: transcript });
      if (WANTS_ANSWER.has(question)) expectAnswer();
      if (!(handsFree && question === "off_topic")) void speak(text.questions[question], spoken);
      return;
    }
    // Read the workout again: the person may have edited it while waiting.
    const { active, profile } = useStore.getState();
    if (active?.id !== workoutId) return;
    const [only] = actions;
    if (actions.length === 1 && only?.type === "get_summary") {
      markSteps(["ask"]);
      tell({ ok: true, message: summary(only.period, useStore.getState().workouts, active, profile.weeklyGoal, text) }, transcript, spoken);
      return;
    }
    const result = applyVoice(active, useVoiceHistory.getState().entries, actions, profile, spoken);
    misses.current = 0;
    const caution = result.ok ? voiceCaution(active, result.workout, useStore.getState().injuries, spoken) : null;
    const seen = counts.current;
    finish(result, transcript, caution);
    // The screen turns to the next exercise by itself, so in hands-free Inko says which one.
    const page = result.ok && handsFree && seen ? pageAfterChange(seen, result.workout.exercises) : null;
    const next = result.ok && page !== active.exercises.find((e) => e.exerciseId === openNow.current)?.id ? result.workout.exercises.find((e) => e.id === page && !e.sets.some((x) => x.done)) : undefined;
    const known = next && active.exercises.some((e) => e.id === next.id);
    void speak([result.speech, caution, known ? text.nextExercise(exerciseById(next.exerciseId).name) : null].filter(Boolean).join(" "), spoken);
  };

  const recorder = useClipRecorder(
    (uri) => {
      const id = useStore.getState().active?.id;
      if (id) void send(uri, id);
    },
    (text) => {
      setHandsFree(false);
      setNote({ text, tone: "bad" });
    },
  );

  // Listens again whenever nothing else is going on.
  useEffect(() => {
    if (handsFree && recorder.state === "idle" && !thinking && !talking) {
      byItself.current = true;
      void recorder.start(expecting ? "hands_free_answer" : "hands_free");
    }
    if (!handsFree && !byItself.current && expecting && recorder.state === "idle" && !thinking && !talking) {
      setExpecting(false);
      setAnswering(true);
      void recorder.start("answer");
    }
    // Turned off, maybe while the mic was still opening.
    if (!handsFree && byItself.current && recorder.state === "recording") void recorder.cancel();
    if (!handsFree && byItself.current && recorder.state === "idle") {
      byItself.current = false;
      recorder.releaseHeadset();
    }
  }, [handsFree, recorder, thinking, talking, expecting]);

  // Phones don't let an app keep the mic in the background, so turn it off there.
  useEffect(() => {
    if (!handsFree) return;
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "background") setHandsFree(false);
    });
    return () => sub.remove();
  }, [handsFree]);

  const toggleHandsFree = () => {
    buzz("tap");
    unlockSpeaker();
    hush();
    misses.current = 0;
    dropAnswer();
    setNote(null);
    // Turning it off by hand also stops it from starting by itself next time.
    if (handsFree) useStore.setState({ handsFree: false });
    setHandsFree(!handsFree);
  };

  const listened = useRef(false);
  useEffect(() => {
    if (!listenNow || listened.current) return;
    listened.current = true;
    if (listenNow === "hands_free") setHandsFree(true);
    else void recorder.start("tap");
  }, [listenNow, recorder]);

  /** Silent, because someone who taps Undo is already looking at the screen. */
  const undo = () => {
    hush();
    askedExerciseAt.current = 0;
    // The question was about the set that's going away.
    if (answering) void recorder.cancel();
    dropAnswer();
    const { active, profile } = useStore.getState();
    if (active) finish(undoVoice(active, useVoiceHistory.getState().entries, lang, profile.unit));
  };

  const close = () => {
    hush();
    if (answering) void recorder.cancel();
    dropAnswer();
    setNote(null);
  };

  const recording = recorder.state === "recording";
  // Hands-free opens and closes the mic all the time, so only thinking counts as waiting there.
  const waiting = thinking || (!handsFree && (recorder.state === "opening" || recorder.state === "closing"));
  const micState = thinking || recorder.state === "closing" ? "thinking" : recording ? "listening" : "idle";
  useEffect(() => {
    setMic(micState);
    return () => setMic("idle");
  }, [micState]);

  const press = () => {
    buzz("tap");
    unlockSpeaker();
    hush(); // Or the mic would record Inko.
    if (recording) return void recorder.stop();
    if (handsFree) return; // It starts listening by itself once Inko is quiet.
    dropAnswer();
    setNote(null);
    void recorder.start("tap");
  };

  const status = thinking
    ? VOICE_TEXT[lang].thinking
    : handsFree
      ? talking
        ? "Inko is talking. Tap to skip"
        : recorder.hearing
          ? "I hear you…"
          : LISTENING
      : recording
        ? recorder.hearing
          ? "I hear you…"
          : answering
            ? "Listening for your answer"
            : "Speak now"
        : waiting
          ? "Wait…"
          : null;

  const listeningOnly = handsFree && status === LISTENING;
  const left = status && !(listeningOnly && resting) ? "status" : resting ? "resting" : null;
  const usedVoice = useVoiceHistory((st) => st.entries.length > 0);
  // A tip of the demo gives its own sentence, and two would confuse.
  const guided = useDemo((st) => st.on && st.showing !== null);

  return (
    <View ref={guideRef("voice")} collapsable={false} style={{ gap: space.sm }}>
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

      {handsFree ? <StayAwake /> : null}
      {/* Only until the first set by voice. After that they know what to say. */}
      {!left && !note && !usedVoice && !guided ? (
        <Text style={s.example} numberOfLines={1}>
          {example ? `Say “${example}”` : "Say a set, like “bench 60 kilo, 8 reps”"}
        </Text>
      ) : null}
      <View style={s.row}>
        {left ? (
          <View style={{ flex: 1 }}>
            {left === "resting" ? (
              resting
            ) : (
              <View style={s.status} accessibilityLiveRegion="polite">
                {recording ? <LiveDot /> : null}
                <Text style={s.statusText} numberOfLines={1}>
                  {status}
                </Text>
                {recording && !handsFree ? <Seconds startedAt={recorder.startedAt} /> : null}
              </View>
            )}
          </View>
        ) : null}
        {recording && !handsFree ? null : (
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel="Hands-free"
            accessibilityState={{ checked: handsFree }}
            onPress={toggleHandsFree}
            style={({ pressed }) => [s.hands, left ? s.handsSmall : s.handsWide, handsFree && s.handsOn, pressed && { opacity: 0.7 }]}
          >
            <Icon name="headset" size={22} color={handsFree ? colors.onSuccess : colors.accent} />
            {left ? (
              // While resting the timer needs the room; the green button already says it's on.
              handsFree && left !== "resting" ? <Text style={s.handsStop}>Stop</Text> : null
            ) : (
              <View style={{ flexShrink: 1 }}>
                <Text style={s.handsTitle} numberOfLines={1}>
                  Hands-free
                </Text>
                <Text style={s.handsHint} numberOfLines={1}>
                  Just talk, no tapping
                </Text>
              </View>
            )}
          </Pressable>
        )}
        <Pressable
          ref={guideRef("mic")}
          accessibilityRole="button"
          accessibilityLabel={handsFree ? "Send now" : recording ? "Stop and send" : "Speak a set"}
          accessibilityState={{ disabled: waiting, busy: waiting }}
          disabled={waiting}
          onPress={press}
          style={({ pressed }) => [s.mic, recording && s.micOn, (pressed || waiting) && { opacity: 0.75 }]}
        >
          {waiting ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <Icon name={talking ? "volume-high" : recording && !handsFree ? "stop" : "mic"} size={26} color={recording ? colors.onRecording : colors.onAccent} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

const LISTENING = "Say your set";

/** A phone that locks itself would also turn the mic off. */
function StayAwake() {
  useEffect(() => {
    // A browser may refuse, for example in a hidden tab. Hands-free still works then.
    const on = activateKeepAwakeAsync("hands-free").then(() => true, () => false);
    return () => {
      void on.then((active) => (active ? deactivateKeepAwake("hands-free") : undefined)).catch(() => {});
    };
  }, []);
  return null;
}

function Seconds({ startedAt }: { startedAt: number }) {
  const now = useNow(250);
  return <Text style={s.liveTime}>{formatClock(Math.max(0, Math.floor((now - startedAt) / 1000)))}</Text>;
}

/** A blinking dot while the mic is on. */
function LiveDot() {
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
  return <Animated.View style={[s.liveDot, { opacity: pulse }]} />;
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
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 60 },
  example: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  status: { flexDirection: "row", alignItems: "center", gap: space.sm },
  statusText: { flexShrink: 1, color: colors.text, fontSize: 15, fontWeight: "600" },
  liveDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.recording },
  liveTime: { color: colors.textMuted, fontSize: 15, fontWeight: "600", fontVariant: ["tabular-nums"] },
  hands: { height: 60, borderRadius: radius.md, flexDirection: "row", alignItems: "center", gap: space.md, backgroundColor: colors.card },
  handsWide: { flex: 1, paddingHorizontal: space.lg + 2, borderWidth: 1, borderColor: colors.border },
  handsSmall: { minWidth: 60, justifyContent: "center", gap: 6, paddingHorizontal: space.md },
  handsTitle: { color: colors.text, fontSize: 16, fontWeight: "700", lineHeight: 21 },
  handsHint: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  handsStop: { color: colors.onSuccess, fontSize: 15, fontWeight: "700" },
  handsOn: { backgroundColor: colors.success },
  mic: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", backgroundColor: colors.accent },
  micOn: { backgroundColor: colors.recording },
}));
