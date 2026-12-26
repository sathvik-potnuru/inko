/**
 * Sends every clip to Saaras and Dictate, and checks the numbers they heard.
 * Run it with: npm run bench:speech
 */
import { readFileSync, writeFileSync } from "node:fs";
import { numbersSaid } from "../../apps/api/src/actions/numbers.ts";
import { EXERCISES } from "../../packages/shared/src/exercises.ts";
import { clipPath, DAMAGE, makeClips, SENTENCES } from "./clips.mjs";

const key = process.env.SARVAM_API_KEY;
if (!key) throw new Error("Add SARVAM_API_KEY to apps/api/.env first.");

const names = EXERCISES.map((exercise) => exercise.name);
const saaras = (language_code) => ({
  path: "/speech-to-text",
  fields: { model: "saaras:v4", mode: "codemix", language_code, keyterms: JSON.stringify(names) },
});

// Both Saaras rows matter: Inko detects the language unless the person picks
// one, and Dictate is told the language, so only the second row is a fair match.
const OPTIONS = {
  "Saaras V4, language detected": () => saaras("unknown"),
  "Saaras V4, language given": (lang) => saaras(lang),
  "Dictate, language given": (lang) => ({
    path: "/v2/dictate",
    fields: { mode: "codemix", language_code: lang, vocabulary: JSON.stringify(names.map((word) => ({ word }))) },
  }),
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Sends one clip. Waits and tries again when Sarvam is busy or limits us. */
async function listen({ path, fields }, file) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const form = new FormData();
    form.append("file", new Blob([readFileSync(file)], { type: "audio/wav" }), "clip.wav");
    for (const [name, value] of Object.entries(fields)) form.append(name, value);
    const response = await fetch(`https://api.sarvam.ai${path}`, {
      method: "POST",
      headers: { "api-subscription-key": key },
      body: form,
      signal: AbortSignal.timeout(20_000),
    }).catch(() => null);
    if (response?.ok) {
      const body = await response.json();
      return body.text ?? body.transcript ?? "";
    }
    if (response && response.status !== 429 && response.status < 500) {
      throw new Error(`${path} refused the request: ${response.status} ${await response.text()}`);
    }
    await wait(5000 * (attempt + 1));
  }
  return null; // Not tested. This is never counted as a wrong answer.
}

await makeClips(key);

const jobs = Object.entries(OPTIONS).flatMap(([option, request]) =>
  Object.keys(DAMAGE).flatMap((damage) => SENTENCES.map((sentence) => ({ option, request, damage, sentence }))),
);
const results = new Array(jobs.length);
let next = 0;

await Promise.all(
  Array.from({ length: 4 }, async () => {
    while (next < jobs.length) {
      const index = next++;
      const { option, request, damage, sentence } = jobs[index];
      const heard = await listen(request(sentence.lang), clipPath(damage, sentence.id));
      const found = numbersSaid(heard ?? "");
      const extra = (heard?.match(/\d+/g) ?? []).map(Number).filter((n) => !sentence.numbers.includes(n));
      results[index] = {
        option,
        damage,
        clip: sentence.id,
        said: sentence.meaning,
        heard,
        // Right means every number was heard, and no other number was added.
        right: heard === null ? null : extra.length === 0 && sentence.numbers.every((n) => found.includes(n)),
      };
    }
  }),
);

writeFileSync(
  new URL("./results.json", import.meta.url),
  `${JSON.stringify({ date: new Date().toISOString().slice(0, 10), results }, null, 2)}\n`,
);

const score = (option, damage) => {
  const tested = results.filter((r) => r.option === option && r.damage === damage && r.right !== null);
  return `${tested.filter((r) => r.right).length} of ${tested.length}`;
};
console.log(`| Recording | ${Object.keys(OPTIONS).join(" | ")} |`);
for (const damage of Object.keys(DAMAGE)) {
  console.log(`| ${damage} | ${Object.keys(OPTIONS).map((option) => score(option, damage)).join(" | ")} |`);
}
