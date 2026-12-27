/**
 * Plays one of Inko's replies in a browser.
 *
 * Safari on iPhone allows sound only from a tap, and a reply comes about a
 * second after the last one. It does let an audio element that has already
 * played during a tap play again later. So there is one element, unlocked by the
 * mic button and used for every reply. expo-audio makes a new one for each clip.
 */

/** The shortest valid sound file: a WAV header and one silent sample. */
const SILENCE = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";

let element: HTMLAudioElement | null = null;
let unlocked = false;
let url: string | null = null;
let ended: (() => void) | null = null;

function getElement(): HTMLAudioElement {
  element ??= new Audio();
  return element;
}

/** Call this directly from a tap, before anything is awaited. */
export function unlockSpeaker(): void {
  if (unlocked) return;
  const audio = getElement();
  audio.src = SILENCE;
  audio.play().then(
    () => {
      unlocked = true;
    },
    () => {}, // The next tap tries again.
  );
}

/** Plays a clip once, replacing any other, and resolves when it ends or is stopped. */
export async function playClip(mp3: ArrayBuffer): Promise<void> {
  stopClip();
  const audio = getElement();
  url = URL.createObjectURL(new Blob([mp3], { type: "audio/mpeg" }));
  audio.src = url;
  const end = new Promise<void>((resolve) => (ended = resolve));
  audio.onended = () => stopClip();
  await audio.play();
  await end;
}

export function stopClip(): void {
  if (!url) return;
  getElement().pause();
  URL.revokeObjectURL(url);
  url = null;
  ended?.();
  ended = null;
}
