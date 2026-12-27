/**
 * Plays one of Inko's replies on a phone. speaker.web.ts does the same in a
 * browser. Use speak.ts from screens, not this file.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from "expo-audio";
import { File, Paths } from "expo-file-system";
import { newId } from "./id";

let current: { file: File; player: AudioPlayer | null; ended: () => void } | null = null;

/** Only browsers need this. */
export function unlockSpeaker(): void {}

/** Plays a clip once, replacing any other, and resolves when it ends or is stopped. The player needs a file, so it's saved until the clip ends. */
export async function playClip(mp3: ArrayBuffer): Promise<void> {
  stopClip();
  const file = new File(Paths.cache, `reply-${newId()}.mp3`);
  let ended = () => {};
  const end = new Promise<void>((resolve) => (ended = resolve));
  const clip: NonNullable<typeof current> = { file, player: null, ended };
  current = clip;
  file.write(new Uint8Array(mp3));
  // Recording mode makes an iPhone play quietly, through the earpiece. Music
  // gets quieter while Inko talks, instead of stopping.
  await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, interruptionMode: "duckOthers" });
  if (current !== clip) return; // The mic was tapped meanwhile.
  clip.player = createAudioPlayer(file.uri);
  clip.player.addListener("playbackStatusUpdate", (status) => {
    if (status.didJustFinish && current === clip) stopClip();
  });
  clip.player.play();
  await end;
}

export function stopClip(): void {
  if (!current) return;
  const { file, player, ended } = current;
  current = null;
  ended();
  player?.pause();
  player?.remove();
  if (file.exists) file.delete();
}
