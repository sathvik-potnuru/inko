import type { Control } from "@inko/shared";
import { exercisesNamed } from "./names";
import { numbersSaid } from "./numbers";
import { VALUE_OF } from "./numberWords";

/**
 * Recognises short commands about the rest timer and the page on the screen, such as
 * "skip rest", "30 second aur" and "next exercise".
 *
 * These have few ways to be said, so plain rules read them. That skips Sarvam 105B:
 * the answer comes sooner, costs less, and is the same every time.
 *
 * What keeps this safe: a sentence with a set, an exercise, a "don't" or a question in it
 * goes to 105B as before, so a set is never lost because it was near the word "rest".
 * If the sentence names the rest, other words are fine, because people don't talk in
 * commands: "No, start the rest for 35 seconds". If it doesn't, as in "add 30 seconds",
 * every word must be one we know.
 */

type Meaning = "rest" | "end" | "more" | "less" | "start" | "next" | "previous" | "exercise" | "second" | "minute" | "filler";

// English, then Hindi (in both scripts, because people type it too), then Telugu.
const WORDS: Record<Meaning, string> = {
  rest: "rest resting timer रेस्ट आराम टाइमर రెస్ట్ విశ్రాంతి టైమర్",
  end: "skip stop end finish over done cancel complete completed close enough khatam band roko bas pura poora remove hatao hata स्किप स्टॉप बंद खत्म ख़त्म रोको छोड़ो बस पूरा पूरी हटाओ हटा हटाना కంప్లీట్ పూర్తి చాలు అయిపోయింది తీసెయ్యి తీసేయ్ స్కిప్ ఆపు ఆపెయ్ ఆపేయ్ ఆపెయ్యి ఆపేయి వద్దు",
  more: "more add extra another longer increase extend plus aur badhao और बढ़ाओ बढ़ा जोड़ो ज़्यादा ज्यादा ఇంకా ఇంకో మరో పెంచు ఎక్కువ యాడ్",
  less: "less reduce minus shorter decrease kam कम తగ్గించు తక్కువ",
  start: "start begin take shuru शुरू शुरु स्टार्ट స్టార్ట్ మొదలుపెట్టు",
  // "Last exercise" is left out: it can mean the one before or the final one.
  next: "next agla agli agle अगला अगली अगले नेक्स्ट తర్వాతి తర్వాత తరువాతి తరువాత నెక్స్ట్",
  previous: "previous pichla pichli pichle पिछला पिछली पिछले మునుపటి",
  exercise: "exercise एक्सरसाइज एक्सरसाइज़ एक्सरसाईज ఎక్సర్సైజ్ ఎక్సర్‌సైజ్ ఎక్సర్సైజు వ్యాయామం",
  second: "second seconds sec secs सेकंड सेकेंड सेकण्ड सेकंड्स సెకండ్ సెకండ్లు సెకన్ సెకన్లు సెకన్ల సెకండ్స్",
  minute: "minute minutes min mins मिनट मिनिट నిమిషం నిమిషాలు నిమిషాల మినిట్",
  filler:
    "the a an my for of to please now go move on give me i want need is it let s ok okay inko time by can could would you just then so yes yeah hey this open show " +
    "karo kar kardo de ka ki ke ko par pe jao chalo ho gaya hai करो कर दे का की के को पर पे में जाओ चलो चाहिए हो गया है प्लीज प्लीज़ " +
    "చెయ్యి చేయి చెయ్ చేయ్ కి కు వెళ్ళు వెళ్లు పద ఇవ్వు",
};

/** Some letters, such as ज़, can be stored in two ways, and Telugu may have an invisible joiner. */
const clean = (text: string) => text.normalize("NFC").replace(/[\u200c\u200d]/g, "").toLowerCase();

const MEANING = new Map(
  Object.entries(WORDS).flatMap(([meaning, words]) => clean(words).split(" ").map((word) => [word, meaning as Meaning] as const)),
);

/** The same as the timer's own + and − buttons, for "more rest" without a time. */
const STEP_SECONDS = 15;
/** Nobody rests longer between sets, so a bigger number was misheard. */
const MAX_SECONDS = 15 * 60;

const isNumber = (word: string) => /^\p{Nd}/u.test(word) || VALUE_OF.has(word);

/**
 * Reads how long: "90 seconds", "2 minutes", "one minute thirty seconds" or "a minute".
 *
 * @returns seconds, null if no time was said, or "unclear" if there is one we can't read
 */
function timeSaid(words: string[]): number | null | "unclear" {
  let total: number | null = null;
  const units = new Set<string>();
  let number: string[] = [];
  let before = "";
  for (const word of words) {
    const meaning = MEANING.get(word);
    if (isNumber(word)) {
      // "30, 45 seconds" has two numbers with something between them.
      if (number.length > 0 && !isNumber(before)) return "unclear";
      number.push(word);
    } else if (meaning === "second" || meaning === "minute") {
      // "30 seconds, actually 45 seconds" is a change of mind, not 75.
      if (units.has(meaning)) return "unclear";
      units.add(meaning);
      const single = meaning === "minute" && number.length === 0 ? 1 : null;
      // "Forty five" is read as 40, 5 and 45. The largest is the whole number.
      const amount = single ?? Math.max(...numbersSaid(number.join(" ")));
      if (!(amount > 0) || (number.length > 1 && number.some((n) => /^\p{Nd}/u.test(n)))) return "unclear";
      total = (total ?? 0) + amount * (meaning === "minute" ? 60 : 1);
      number = [];
    }
    before = word;
  }
  // A number that belongs to neither, such as in "add 10".
  if (number.length > 0) return "unclear";
  return total !== null && total > MAX_SECONDS ? "unclear" : total;
}

/**
 * "No," at the start answers what happened before. It doesn't turn the command around.
 * Without a comma it counts only before a word that starts something, because "no skip
 * rest" can mean "don't".
 */
const OPENING_NO = /^\s*(?:(?:no|nah|nope|nahi|nahin|नहीं|नही|లేదు|కాదు)\s*[,.!।]+\s*|no\s+(?=(?:start|set|add|make)\s))+/u;
/** "Set the rest to 35 seconds". The other "set" is one a person lifts. */
const SET_THE_REST = /(?<![\p{L}\p{M}])set\s+(?=(?:(?:the|a|my|this)\s+)?(?:rest|timer)(?![\p{L}\p{M}]))/u;
/** Turns a command around, or only asks about the rest. */
const NOT_A_COMMAND =
  /(?<![\p{L}\p{M}])(?:no|not|don|dont|didn|never|without|nahi|nahin|mat|नहीं|नही|मत|లేదు|కాదు|how|what|when|why|which|kitna|kitne|kab|कितना|कितने|कब|क्यों|ఎంత|ఎప్పుడు)(?![\p{L}\p{M}])/u;

/**
 * @param spoken what the person said or typed
 * @returns the command, or null if the sentence is anything else, even in part
 */
export function readControl(spoken: string): Control | null {
  const text = clean(spoken).replace(OPENING_NO, "").replace(SET_THE_REST, "start ");
  // "1:30", "1/2" and "-20" need more than single words.
  if (/\p{Nd}\s*[:/,]\s*\p{Nd}|[-−]\s*\p{Nd}/u.test(text)) return null;
  const words = text.match(/\p{Nd}+(?:\.\p{Nd}+)?|[\p{L}\p{M}]+/gu) ?? [];
  // In Hindi, "do" is both "two" and "give". At the end nothing is left to count.
  if (words.length > 1 && ["do", "दो"].includes(words.at(-1)!)) words.pop();
  const known = words.every((word) => isNumber(word) || MEANING.has(word));
  if (!known && (!mentionsRest(text) || NOT_A_COMMAND.test(text))) return null;

  const said = new Set(words.filter((word) => !isNumber(word)).map((word) => MEANING.get(word) ?? "filler"));
  said.delete("filler");
  // "Take more rest" and "take me to the next exercise" start nothing.
  if (["more", "less", "next", "previous"].some((m) => said.has(m as Meaning))) said.delete("start");
  const only = (...meanings: Meaning[]) => said.size === meanings.length && meanings.every((m) => said.has(m));

  const time = timeSaid(words);
  if (time === "unclear") return null;
  if (time === null) {
    if (only("next", "exercise") || only("next")) return { type: "go", to: "next" };
    if (only("previous", "exercise")) return { type: "go", to: "previous" };
    if (only("rest", "end")) return { type: "rest", do: "skip" };
    if (only("rest", "start")) return { type: "rest", do: "start", seconds: null };
    if (only("rest", "more")) return { type: "rest", do: "change", seconds: STEP_SECONDS };
    if (only("rest", "less")) return { type: "rest", do: "change", seconds: -STEP_SECONDS };
    return null;
  }
  said.delete("second");
  said.delete("minute");
  // "Reduce the rest to 20 seconds" says how long it should be, not how much to take away.
  const exact = words.some((word, i) => word === "to" && isNumber(words[i + 1] ?? ""));
  if (exact && (only("rest", "more") || only("rest", "less"))) return { type: "rest", do: "start", seconds: time };
  if (only("more") || only("rest", "more")) return { type: "rest", do: "change", seconds: time };
  if (only("less") || only("rest", "less")) return { type: "rest", do: "change", seconds: -time };
  if (only("rest") || only("rest", "start")) return { type: "rest", do: "start", seconds: time };
  return null;
}

/** Words about a set. With one of these, the sentence isn't about the timer: "complete the rest of my sets". */
const ABOUT_SETS = /(?<![\p{L}\p{M}])(?:sets?|reps?|workouts?|kgs?|kilos?|pounds?|lbs?|सेट|रेप्स|किलो|సెట్\p{M}*|రెప్స్|కిలో\p{L}*)(?![\p{L}\p{M}])/iu;

/**
 * True if a sentence is about the rest timer but `readControl` couldn't read it.
 *
 * Nobody can list every way to say it. 105B knows nothing about the timer, so it once
 * answered "Complete the rest" with "How many?". With this, Inko says what works instead.
 */
export function mentionsRest(spoken: string): boolean {
  const words = clean(spoken).match(/[\p{L}\p{M}]+/gu) ?? [];
  return words.some((word) => MEANING.get(word) === "rest") && !ABOUT_SETS.test(spoken.normalize("NFC")) && exercisesNamed(spoken).length === 0;
}
