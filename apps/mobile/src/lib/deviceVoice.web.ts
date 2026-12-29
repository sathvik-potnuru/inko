/** Says something with a voice that is on the device, so nothing is sent anywhere and it costs no credits. */
const synth = typeof speechSynthesis === "undefined" ? null : speechSynthesis;
// Browsers load their voices late, and only start when asked.
synth?.getVoices();

/** @returns false if this device has no voice of its own for the language */
export function sayOnDevice(text: string, lang: string, done: () => void): boolean {
  const voice = synth?.getVoices().find((v) => v.localService && v.lang.toLowerCase().startsWith(lang));
  if (!synth || !voice) return false;
  synth.cancel();
  const words = new SpeechSynthesisUtterance(text);
  words.voice = voice;
  words.lang = voice.lang;
  words.pitch = 1.35;
  words.onend = done;
  words.onerror = done;
  synth.speak(words);
  return true;
}
export const hushDevice = (): void => synth?.cancel();
