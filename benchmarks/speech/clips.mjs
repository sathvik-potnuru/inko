/**
 * Makes the test clips: 8 clear sentences spoken by Sarvam's Bulbul voices, and
 * 6 damaged copies of each. Needs ffmpeg.
 *
 * The audio is not in the repo, because Sarvam's terms limit sharing generated
 * audio as separate files. New clips will differ slightly from ours, so a score
 * may move by a clip or two.
 */
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const ffmpeg = (...args) => promisify(execFile)("ffmpeg", ["-v", "error", "-y", ...args]);
const CLIPS = fileURLToPath(new URL("./clips/", import.meta.url));

/** The sentences, who speaks them, and the numbers that must be heard. */
export const SENTENCES = [
  { id: "c0_rahul", lang: "hi-IN", text: "बेंच साठ किलो, आठ रेप्स हो गए", meaning: "Bench 60 kilo, 8 reps", numbers: [60, 8] },
  { id: "c0_priya", lang: "hi-IN", text: "बेंच साठ किलो, आठ रेप्स हो गए", meaning: "Bench 60 kilo, 8 reps", numbers: [60, 8] },
  { id: "c1_amit", lang: "hi-IN", text: "लेटरल रेज़ सात किलो, बारह रेप्स", meaning: "Lateral raise 7 kilo, 12 reps", numbers: [7, 12] },
  { id: "c2_neha", lang: "hi-IN", text: "स्क्वाट सत्तर किलो, पाँच रेप्स, तीन सेट", meaning: "Squat 70 kilo, 5 reps, 3 sets", numbers: [70, 5, 3] },
  { id: "c3_kabir", lang: "hi-IN", text: "डेडलिफ्ट एक सौ बीस किलो, पाँच रेप्स", meaning: "Deadlift 120 kilo, 5 reps", numbers: [120, 5] },
  { id: "c4_varun", lang: "en-IN", text: "Bench sixty kilo, eight reps", meaning: "Bench 60 kilo, 8 reps", numbers: [60, 8] },
  { id: "c5_pooja", lang: "en-IN", text: "Lat pulldown forty five kilo, twelve reps", meaning: "Lat pulldown 45 kilo, 12 reps", numbers: [45, 12] },
  { id: "c6_gokul", lang: "ta-IN", text: "பெஞ்ச் அறுபது கிலோ, எட்டு ரெப்ஸ்", meaning: "Bench 60 kilo, 8 reps", numbers: [60, 8] },
];

// Removes the silence before the first word, then the first 0.35 s of speech.
const CUT_START = "silenceremove=start_periods=1:start_threshold=-40dB,atrim=start=0.35";

/** How each kind of damage is made, as ffmpeg options. */
export const DAMAGE = {
  clear: null,
  quiet: ["-af", "volume=-35dB"],
  fast: ["-af", "atempo=1.6"],
  bluetooth: ["-af", "highpass=f=300,lowpass=f=3000,aresample=8000,acompressor", "-ar", "8000"],
  startcut: ["-af", CUT_START],
  endcut: ["-af", `areverse,${CUT_START},areverse`],
  loudnoise: [
    "-f", "lavfi", "-i", "anoisesrc=color=pink:r=16000:a=0.5",
    "-filter_complex", "[0:a]volume=0.5[a];[a][1:a]amix=inputs=2:duration=first:normalize=0",
  ],
};

/** @returns where one clip is stored */
export const clipPath = (damage, id) => `${CLIPS}${damage}_${id}.wav`;

/** Asks Bulbul to speak one sentence, and saves it. */
async function speak({ id, lang, text }, key) {
  const response = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST",
    headers: { "api-subscription-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      text,
      language_code: lang,
      model: "bulbul:v3",
      speaker: id.split("_")[1],
      speech_sample_rate: 16000,
      output_audio_codec: "wav",
    }),
  });
  if (!response.ok) throw new Error(`Bulbul failed for ${id}: ${response.status}`);
  writeFileSync(clipPath("clear", id), Buffer.from((await response.json()).audios[0], "base64"));
}

/** Makes any clip that is missing. Existing clips are kept, to save credits. */
export async function makeClips(key) {
  mkdirSync(CLIPS, { recursive: true });
  await Promise.all(
    SENTENCES.map(async (sentence) => {
      const clear = clipPath("clear", sentence.id);
      if (!existsSync(clear)) await speak(sentence, key);
      for (const [damage, options] of Object.entries(DAMAGE)) {
        const path = clipPath(damage, sentence.id);
        if (options && !existsSync(path)) await ffmpeg("-i", clear, ...options, path);
      }
    }),
  );
}
