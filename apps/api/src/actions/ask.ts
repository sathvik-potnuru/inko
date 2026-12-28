import type { Control, HistoryPeriod, MuscleGroup } from "@inko/shared";
import { exercisesNamed } from "./names";
import { numbersSaid } from "./numbers";

/**
 * Recognises "repeat" and questions about past workouts, with plain rules like
 * control.ts. 105B isn't asked, so its prompt, and how well it reads sets, stay the same.
 *
 * The server never sees anyone's history. It only says what was asked, and the app looks
 * it up on the phone.
 */

const clean = (text: string) => text.normalize("NFC").replace(/[\u200c\u200d]/g, "").toLowerCase();
const wordsOf = (text: string) => clean(text).match(/[\p{L}\p{M}]+|\p{Nd}+/gu) ?? [];
/** One of these words, whole. `\b` doesn't work for Indian scripts. */
const word = (list: string) => new RegExp(`(?<![\\p{L}\\p{M}])(?:${clean(list)})(?![\\p{L}\\p{M}])`, "u");

const SAME = new Set(clean("same repeat सेम रिपीट वही वैसा दोहराओ అదే సేమ్ రిపీట్ రిపీటు").split(" "));
/** Words that add nothing. Any other word, or a number, makes it a set or something else. */
const AROUND = new Set(
  clean(
    "again one more another set sets the that a it as last before do did log add please inko ok okay yes and weight reps " +
      "ek aur wahi phir se fir karo kar do एक और फिर से करो कर दो सेट रेप्स वेट का की लिखो लिख " +
      "ఒక ఇంకో ఇంకొక మళ్ళీ మళ్లీ సెట్ చెయ్యి చేయి రాయి రెప్స్ వెయిట్",
  ).split(" "),
);
SAME.add("wahi");

/** "Same again", "repeat", "ek aur same". Not "same weight, 6 reps", which is a new set with its own number. */
function readRepeat(spoken: string): Control | null {
  const words = wordsOf(spoken);
  if (!words.some((w) => SAME.has(w)) || !words.every((w) => SAME.has(w) || AROUND.has(w))) return null;
  // "Same weight" alone leaves the reps open, and the other way round.
  const weight = words.some((w) => ["weight", "वेट", "వెయిట్"].includes(w));
  const reps = words.some((w) => ["reps", "रेप्स", "రెప్స్"].includes(w));
  return weight === reps ? { type: "repeat" } : null;
}

const LAST = word("when|last time (?:i|we)|when was the last time|kab|aakhri baar|कब|आखिरी बार|आख़िरी बार|पिछली बार कब|ఎప్పుడు|చివరిసారి|చివరి సారి");
const BEST = word("best|heaviest|personal record|pr|max|सबसे भारी|सबसे ज़्यादा|सबसे ज्यादा|बेस्ट|బెస్ట్|అత్యధిక");
const ABOUT_ME = word("what|whats|what s|which|how much|my|mera|meri|kya|kitna|मेरा|मेरी|मेरे|क्या|कितना|నా|ఎంత|ఏంటి");
const COUNT = word("how many (?:times|days|workouts|sessions)|how often|kitni baar|kitne din|कितनी बार|कितने दिन|कितने वर्कआउट|ఎన్ని సార్లు|ఎన్నిసార్లు|ఎన్ని రోజులు|ఎన్ని వర్కౌట్లు");
/** A plan, a wish or a "don't", not a question about the past. */
const NOT_PAST = word("should|goal|target|want|need|will|next|same|not|don|can|चाहिए|गोल|लक्ष्य|सेम|नहीं|కావాలి|గోల్|సేమ్");
const THIS = word("this|it|isko|yeh|ye|इस|इसे|इसका|इसकी|यह|ये|ఇది|దీన్ని|దీని|ఈ");
const TRAINING = word("train|trained|training|work out|worked out|workout|workouts|gym|sessions?|वर्कआउट|जिम|ట్రైనింగ్|వర్కౌట్|వర్కౌట్లు|జిమ్");

const MUSCLES: [MuscleGroup, RegExp][] = [
  ["chest", word("chest|चेस्ट|छाती|ఛాతీ|చెస్ట్")],
  ["back", word("(?:my|train|trained|hit|did|do) back|back day|बैक|పీఠ|బ్యాక్")],
  ["legs", word("legs?|leg day|लेग|लेग्स|पैर|లెగ్స్|కాళ్ళు")],
  ["shoulders", word("shoulders?|शोल्डर|कंधे|షోల్డర్|షోల్డర్స్|భుజాలు")],
  ["arms", word("arms?|biceps?|triceps?|आर्म्स|బైసెప్స్|ఆర్మ్స్")],
  ["core", word("core|abs|कोर|एब्स|కోర్|యాబ్స్")],
];

const PERIODS: [HistoryPeriod, RegExp][] = [
  ["last_week", word("last week|pichle hafte|पिछले हफ्ते|पिछले हफ़्ते|గత వారం|పోయిన వారం")],
  ["last_month", word("last month|pichle mahine|पिछले महीने|గత నెల|పోయిన నెల")],
  ["week", word("this week|is hafte|इस हफ्ते|इस हफ़्ते|ఈ వారం")],
  ["month", word("this month|is mahine|इस महीने|ఈ నెల|ఈ నెలలో")],
  ["year", word("this year|is saal|इस साल|ఈ సంవత్సరం|ఈ ఏడాది")],
  ["today", word("today|aaj|आज|ఈరోజు|ఈ రోజు")],
];
const MONTHS = [
  "january|जनवरी|జనవరి",
  "february|फरवरी|फ़रवरी|ఫిబ్రవరి",
  "in march|back in march|मार्च|మార్చి",
  "april|अप्रैल|ఏప్రిల్",
  "in may|back in may|मई में|మే లో|మేలో",
  "june|जून|జూన్",
  "july|जुलाई|జూలై|జులై",
  "august|अगस्त|ఆగస్టు",
  "september|सितंबर|సెప్టెంబర్",
  "october|अक्टूबर|అక్టోబర్",
  "november|नवंबर|నవంబర్",
  "december|दिसंबर|డిసెంబర్",
].map(word);

/** Other times we can't look up. Answering for all time would sound like an answer to them. */
const OTHER_TIME = word("yesterday|ago|since|between|before|after|last year|days?|weeks|months|years|कल|साल पहले|నిన్న");

/**
 * @param spoken what the person said or typed
 * @returns "repeat", a question about past workouts, or null for anything else
 */
export function readAsk(spoken: string): Control | null {
  const repeat = readRepeat(spoken);
  if (repeat) return repeat;

  const text = clean(spoken);
  if (NOT_PAST.test(text)) return null;
  // Sets have numbers, and these questions don't. "One" and "ek" are often just words.
  // "Do" is two in Hindi, but not in "when did I last do this".
  const counted = /^[\p{ASCII}‘’]*$/u.test(spoken) ? text.replace(/\bdo\b/g, "") : spoken;
  if (numbersSaid(counted).some((n) => n > 1) || /\p{Nd}/u.test(text)) return null;
  const about = COUNT.test(text) ? "count" : BEST.test(text) && ABOUT_ME.test(text) ? "best" : LAST.test(text) ? "last" : null;
  if (about === null) return null;

  const named = [...new Set(exercisesNamed(spoken))];
  if (named.length > 1) return null;
  const muscle = named.length === 0 ? (MUSCLES.find(([, said]) => said.test(text))?.[0] ?? null) : null;

  const month = MONTHS.findIndex((said) => said.test(text));
  const period = month >= 0 ? month + 1 : (PERIODS.find(([, said]) => said.test(text))?.[0] ?? "any");
  // "How many days" counts days. It isn't a time.
  if (period === "any" && OTHER_TIME.test(about === "count" ? text.replace(COUNT, "") : text)) return null;

  // "This week" isn't "this exercise".
  const withoutTime = PERIODS.reduce((t, [, said]) => t.replace(said, ""), text);
  const exercise = named[0] ?? (muscle === null && THIS.test(withoutTime) && !TRAINING.test(withoutTime) ? "open" : null);
  if (exercise === null && muscle === null && !TRAINING.test(text)) return null;
  // The best of what? Only an exercise has one.
  if (about === "best" && exercise === null) return null;
  return { type: "ask", about, exercise, muscle, period };
}
