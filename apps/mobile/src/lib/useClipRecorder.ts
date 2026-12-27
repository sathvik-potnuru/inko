/**
 * Records one short clip. Start and stop are separate taps, or in hands-free
 * mode it stops by itself when the person has finished talking.
 *
 * Opening a microphone takes a moment and anything said before then is lost,
 * so `state` is "recording" only once it is really listening.
 */
import { AudioQuality, IOSOutputFormat, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, type RecordingOptions } from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { SpeechGate } from "./speechGate";

/** Sarvam refuses clips over 30 seconds, so stop just before. */
const MAX_MS = 29_000;
/** People tap Stop while finishing the last word. */
const TAIL_MS = 400;
/** A working mic starts and stops well within this. */
const MIC_WAIT_MS = 5000;

/** Hands-free: a clip with no speech is thrown away after this, and a new one starts. */
const QUIET_CLIP_MS = 12_000;
const LEVEL_CHECK_MS = 100;

/** One channel at 16 kHz is enough for speech, and small clips upload faster. */
const SPEECH: RecordingOptions = {
  isMeteringEnabled: true, // Hands-free needs the loudness.
  extension: ".m4a",
  sampleRate: 16_000,
  numberOfChannels: 1,
  bitRate: 48_000,
  android: { outputFormat: "mpeg4", audioEncoder: "aac" },
  ios: {
    outputFormat: IOSOutputFormat.MPEG4AAC,
    audioQuality: AudioQuality.HIGH,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: { mimeType: "audio/webm", bitsPerSecond: 48_000 },
};

export type RecorderState = "idle" | "opening" | "recording" | "closing";

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("The microphone didn't answer")), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

/** Earphones' own microphones, best first, as Android names them. iPhones and browsers choose by themselves. */
const HEADSET_MICS = ["BluetoothSCO", "MicrophoneWired"];

/**
 * @param onClip called with the clip's address when a recording ends, also when
 *   it ends by itself at the time limit
 * @param onProblem called with a message for the person when the mic can't be used
 */
export function useClipRecorder(onClip: (uri: string) => void, onProblem: (message: string) => void) {
  const recorder = useAudioRecorder(SPEECH);
  const [state, setState] = useState<RecorderState>("idle");
  const [startedAt, setStartedAt] = useState(0);
  const limit = useRef<ReturnType<typeof setTimeout> | null>(null);
  const watch = useRef<ReturnType<typeof setInterval> | null>(null);
  /** True once hands-free hears someone talking. */
  const [hearing, setHearing] = useState(false);
  /** The phone's own mic, to go back to after using the earphones' one. */
  const phoneMic = useRef<string | null>(null);
  const live = useRef(false);
  const mounted = useRef(true);

  // Leaving the screen must turn the mic off.
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (limit.current) clearTimeout(limit.current);
      if (watch.current) clearInterval(watch.current);
      if (live.current) {
        live.current = false;
        try {
          void recorder.stop().catch(() => {});
        } catch {
          // Already released with the screen, which also stops it.
        }
      }
    };
  }, [recorder]);

  /** Uses the earphones' mic if there is one, so the phone can stay on the floor. */
  const useHeadset = () => {
    if (Platform.OS !== "android") return;
    try {
      const inputs = recorder.getAvailableInputs();
      const headset = HEADSET_MICS.map((type) => inputs.find((i) => i.type === type)).find(Boolean);
      if (!headset) return;
      phoneMic.current ??= inputs.find((i) => i.type === "MicrophoneBuiltIn")?.uid ?? null;
      recorder.setInput(headset.uid);
    } catch {
      // Older phones can't switch. The phone's own mic still works.
    }
  };

  /** Lets Bluetooth earphones go back to playing music in full quality. */
  const releaseHeadset = () => {
    const uid = phoneMic.current;
    phoneMic.current = null;
    try {
      if (uid) recorder.setInput(uid);
    } catch {
      // Nothing is recording, so Android lets go of it by itself.
    }
  };

  const start = async (handsFree = false) => {
    if (state !== "idle") return;
    setState("opening");
    try {
      if (Platform.OS !== "web") {
        const permission = await requestRecordingPermissionsAsync();
        if (!permission.granted) throw new Error("denied");
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      }
      // No time limit here: the browser may be showing its permission question.
      await recorder.prepareToRecordAsync();
      if (handsFree) useHeadset();
      recorder.record();
      live.current = true;
      if (!mounted.current) {
        live.current = false;
        await recorder.stop();
        return;
      }
      setStartedAt(Date.now());
      setState("recording");
      if (handsFree) stopAfterSpeech();
      limit.current = setTimeout(() => void stop(0), MAX_MS);
    } catch {
      setState("idle");
      onProblem("Inko can't use the microphone. Allow it in your settings, or enter the set by hand.");
    }
  };

  const stopAfterSpeech = () => {
    const gate = new SpeechGate();
    const from = Date.now();
    watch.current = setInterval(() => {
      const heard = gate.push(recorder.getStatus().metering ?? -160, Date.now());
      setHearing(heard === "speaking");
      if (heard === "ended") void stop(0);
      else if (heard === "quiet" && Date.now() - from > QUIET_CLIP_MS) void stop(0, false);
    }, LEVEL_CHECK_MS);
  };

  /** @param keep false throws the clip away */
  const stop = async (tail = TAIL_MS, keep = true) => {
    if (!live.current) return;
    live.current = false; // A second tap, or the time limit, does nothing now.
    if (limit.current) clearTimeout(limit.current);
    if (watch.current) clearInterval(watch.current);
    setHearing(false);
    setState("closing");
    try {
      await new Promise((resolve) => setTimeout(resolve, tail));
      await withTimeout(recorder.stop(), MIC_WAIT_MS);
      if (!keep) return;
      if (!recorder.uri) throw new Error("No clip");
      if (mounted.current) onClip(recorder.uri);
    } catch {
      if (mounted.current) onProblem("The microphone stopped working. Try again.");
    } finally {
      if (mounted.current) setState("idle");
    }
  };

  return { state, startedAt, hearing, start, stop: () => stop(), cancel: () => stop(0, false), releaseHeadset };
}
