/**
 * What Inko says after a voice command, in the language the person just spoke.
 * Gym words (workout, set, reps) and exercise names stay in English in every
 * language. This file has English, Hindi and Telugu; moreVoiceText.ts has the other eight.
 */
import { REPLY_LANGUAGES, type CommandErrorCode, type Question, type ReplyLang } from "@inko/shared";
import type { BodyArea } from "./injuries";
import { MORE_VOICE_TEXT } from "./moreVoiceText";
import type { Unit } from "./types";

export type { ReplyLang };

/**
 * Words that show a sentence really is English. Gym words, numbers and words
 * people also use in Hindi or Telugu ("last", "sorry", "undo") are left out on
 * purpose. So are "the", "do", "me" and "is", which are also Hindi words in
 * English letters.
 */
const ENGLISH =
  /\b(?:i|i'm|i've|my|it|it's|was|were|that|this|did|does|have|had|for|at|with|and|then|please|want|remove|delete|make|should|not|how|what)\b/i;

/** Alphabets that belong to one language. Devanagari is left out: Hindi and Marathi share it. */
const ALPHABETS: readonly [ReplyLang, RegExp][] = [
  ["te", /[\u0C00-\u0C7F]/],
  ["ta", /[\u0B80-\u0BFF]/],
  ["kn", /[\u0C80-\u0CFF]/],
  ["ml", /[\u0D00-\u0D7F]/],
  ["bn", /[\u0980-\u09FF]/],
  ["gu", /[\u0A80-\u0AFF]/],
  ["pa", /[\u0A00-\u0A7F]/],
  ["or", /[\u0B00-\u0B7F]/],
];

/**
 * Picks the reply language.
 *
 * Many gym sentences belong to no language: a Hindi speaker also says "Bench
 * sixty kilo eight reps", and Saaras calls that English. So when nothing shows
 * the language, Inko stays with the one used before, instead of switching in the
 * middle of a workout.
 *
 * The script is checked first, because Sarvam can name another language when
 * someone mixes in a lot of English. For the same reason, a sentence with only
 * English letters never switches to the eight newer languages: Sarvam once called
 * "Bench 60 kg" Tamil.
 *
 * Hindi and Telugu also count when only Sarvam says so. The others need their own
 * letters: Saaras once called a plain "Bench 60 kg" Tamil, and Inko shouldn't switch
 * for that. People can choose a language too, and then this isn't used.
 *
 * @param detected Sarvam's code such as "te-IN", or null
 * @param transcript what the person said
 * @param before the language of the last reply, or null if there was none
 */
export function replyLanguage(detected: string | null, transcript: string, before: ReplyLang | null = null): ReplyLang {
  const alphabet = ALPHABETS.find(([, letters]) => letters.test(transcript));
  if (alphabet) return alphabet[0];
  if (detected === "te-IN") return "te";
  // Without the full stop "।", which other languages use too.
  if (/[\u0900-\u0963\u0966-\u097F]/.test(transcript)) {
    return detected === "mr-IN" || (detected !== "hi-IN" && before === "mr") ? "mr" : "hi";
  }
  if (detected === "hi-IN") return "hi";
  const onlyLatin = !/[^\p{Script=Latin}\p{Script=Common}]/u.test(transcript);
  return onlyLatin && !ENGLISH.test(transcript) ? (before ?? "en") : "en";
}

/** Whether Inko has replies and a voice in this language. */
export const canReplyIn = (lang: string | null): lang is ReplyLang => (REPLY_LANGUAGES as readonly (string | null)[]).includes(lang);

const sets = (n: number) => `${n} set${n === 1 ? "" : "s"}`;
const exercises = (n: number) => `${n} exercise${n === 1 ? "" : "s"}`;

const en = {
  thinking: "Got it, one moment…",
  howManyReps: "How many reps?",
  howManyWeight: (unit: Unit): string => (unit === "lb" ? "How many pounds?" : "How many kilos?"),
  setsDone: (n: number) => `${sets(n)} done.`,
  /** A weight for Bulbul to read. It says "kg" as "kilogram", which nobody says at the gym. */
  spokenWeight: (n: string, unit: Unit) => `${n} ${unit === "lb" ? "pound" : "kilo"}${n === "1" ? "" : "s"}`,
  okay: "Okay.",
  restSkipped: "Rest over. Next set.",
  restLeft: (seconds: number) => `${seconds} seconds of rest left.`,
  noRest: "No rest is running.",
  restHelp: "For the rest timer, say “skip rest” or “add 30 seconds”.",
  lastExercise: "That was the last exercise. Add one, or tap Finish.",
  firstExercise: "This is the first exercise.",
  injuryNoted: (areas: string) => `Noted: ${areas} injury. I'll warn you about exercises that load it. Remove it in Me when it's better.`,
  injuryCaution: (name: string, areas: string) => `Careful: ${name} can load your ${areas}.`,
  nextExercise: (name: string) => `Next: ${name}.`,
  handsFreeOff: "Hands-free is off.",
  tooNoisy: "I keep mishearing, so hands-free is off. Tap the mic to speak.",
  areas: {
    shoulder: "shoulder",
    elbow: "elbow",
    wrist: "wrist",
    neck: "neck",
    lower_back: "lower back",
    hip: "hip",
    knee: "knee",
    ankle: "ankle",
  } satisfies Record<BodyArea, string>,
  putBack: "Changed back",
  removed: "Removed",
  goalWeek: (n: number) => `Your goal is now ${n} ${n === 1 ? "day" : "days"} a week.`,
  goalSets: (name: string, n: number) => `${name}: today's goal is ${sets(n)}.`,
  goalDone: (name: string, n: number) => `${name}: ${sets(n)} already done.`,
  nothingToRepeat: "There's no finished set to repeat yet.",
  summaryWeek: (days: number, goal: number) => `${days} of ${goal} days this week.`,
  summaryToday: (n: number, m: number) => `${sets(n)} in ${exercises(m)} today.`,
  summaryNone: "No workouts yet. Your first set starts it.",
  summaryRecord: (name: string) => `New record on ${name}!`,
  summaryMore: (percent: number) => `${percent}% more volume than by this time last week.`,
  summaryRested: (muscle: string, n: number) => `You haven't trained ${muscle} in ${n} days.`,
  daysAgo: (n: number) => n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`,
  times: (n: number) => `${n} ${n === 1 ? "time" : "times"}.`,
  beforeNow: (then: string, now: string) => `Before ${then}, now ${now}.`,
  nothingFound: "I can't find that in your workouts.",
  oneChange: "One change at a time, please.",
  timed: (name: string) => `${name} is timed, so enter its seconds by hand for now.`,
  tooManyLogged: (name: string, done: number, wanted: number) => `${name}: ${done} already logged. Undo the extra ones to make it ${wanted}.`,
  alreadyLogged: (name: string, done: number) => `${name}: ${sets(done)} already logged.`,
  weightNotSaved: (name: string) => `${name} has no weight box, so the weight isn't saved.`,
  noWeightToChange: (name: string) => `${name} has no weight box, so there is nothing to change.`,
  nothingToChange: "Nothing said earlier to change. Tap the number to edit it.",
  nothingToUndo: "Nothing said earlier to undo.",
  exerciseChanged: "Changed.",
  rightExercise: "Okay, which exercise was it?",
  problems: {
    bad_request: "That recording couldn't be read. Try again.",
    login_required: "Inko couldn't check your login. Your clip is kept. Try again, or look in Me.",
    daily_limit: "Voice has reached its limit for now. Enter the set by hand.",
    no_speech: "I didn't hear anything. Say it again.",
    too_long: "Too long. Say one set at a time.",
    not_understood: "I didn't get that. Say it another way.",
    sarvam_busy: "Inko is slow right now. Your clip is kept.",
    voice_unavailable: "Voice isn't working right now. Enter the set by hand.",
    offline: "Can't reach Inko. Your clip is kept.",
  } satisfies Record<CommandErrorCode | "offline", string>,
  questions: {
    off_topic: "I only track workouts. Tell me your set.",
    unclear: "I didn't get that. Say it another way.",
    which_exercise: "Which exercise? Say the whole set again.",
    how_many: "How many? Say the whole set again.",
    check_number: "That number doesn't look right. Say the whole set again.",
  } satisfies Record<Question, string>,
};

export type VoiceText = typeof en;

// Inko can have a male or female voice, so no Hindi sentence may show which one it
// is: "मेरा काम … है", not "करता हूँ" or "करती हूँ". test/i18n.test.ts checks this.
const hi: VoiceText = {
  thinking: "एक मिनट…",
  howManyReps: "कितने reps थे?",
  howManyWeight: (unit) => (unit === "lb" ? "कितने पाउंड थे?" : "कितने किलो थे?"),
  setsDone: (n) => `${sets(n)} हो गए।`,
  spokenWeight: (n, unit) => `${n} ${unit === "lb" ? "पाउंड" : "किलो"}`,
  okay: "ठीक है।",
  restSkipped: "Rest खत्म। अगला set करो।",
  restLeft: (seconds) => `Rest के ${seconds} seconds बाकी हैं।`,
  noRest: "अभी कोई rest नहीं चल रहा।",
  restHelp: "Rest के लिए “rest खत्म करो” या “30 seconds और” बोलो।",
  lastExercise: "यह आखिरी exercise थी। नई जोड़ो, या Finish दबाओ।",
  firstExercise: "यह पहली exercise है।",
  injuryNoted: (areas) => `याद रहेगा: ${areas} में चोट है। जिस exercise से उस पर ज़ोर पड़े, उसकी चेतावनी मिलेगी। ठीक होने पर Me में हटा देना।`,
  injuryCaution: (name, areas) => `ध्यान से: ${name} से ${areas} पर ज़ोर पड़ सकता है।`,
  nextExercise: (name) => `अब ${name} की बारी।`,
  handsFreeOff: "Hands-free बंद कर दिया।",
  tooNoisy: "ठीक से सुनाई नहीं दे रहा, इसलिए hands-free बंद किया। बोलने के लिए mic दबाओ।",
  areas: {
    shoulder: "कंधे",
    elbow: "कोहनी",
    wrist: "कलाई",
    neck: "गर्दन",
    lower_back: "कमर",
    hip: "कूल्हे",
    knee: "घुटने",
    ankle: "टखने",
  },
  putBack: "पहले जैसा कर दिया",
  removed: "हटा दिया",
  goalWeek: (n) => `Goal अब हफ्ते में ${n} दिन है।`,
  goalSets: (name, n) => `${name}: आज का goal ${sets(n)}।`,
  goalDone: (name, n) => `${name}: ${sets(n)} पहले ही हो चुके हैं।`,
  nothingToRepeat: "दोहराने के लिए अभी कोई set नहीं है।",
  summaryWeek: (days, goal) => `इस हफ्ते ${goal} में से ${days} दिन।`,
  summaryToday: (n, m) => `आज ${sets(n)}, ${exercises(m)}।`,
  summaryNone: "अभी कोई workout नहीं है। पहला set यहीं से शुरू होता है।",
  summaryRecord: (name) => `${name} में नया record!`,
  summaryMore: (percent) => `पिछले हफ्ते इस समय से ${percent}% ज़्यादा volume।`,
  summaryRested: (muscle, n) => `${muscle} को ${n} दिन हो गए।`,
  daysAgo: (n) => n === 0 ? "आज" : n === 1 ? "कल" : `${n} दिन पहले`,
  times: (n) => `${n} बार।`,
  beforeNow: (then, now) => `पहले ${then}, अब ${now}।`,
  nothingFound: "तुम्हारे workouts में यह नहीं मिला।",
  oneChange: "एक बार में एक ही बदलाव बोलो।",
  timed: (name) => `${name} में समय गिना जाता है। अभी seconds हाथ से भरो।`,
  tooManyLogged: (name, done, wanted) => `${name}: ${sets(done)} पहले से हैं। ${wanted} करने के लिए बाकी हटाओ।`,
  alreadyLogged: (name, done) => `${name}: ${sets(done)} पहले से लिखे हैं।`,
  weightNotSaved: (name) => `${name} में weight नहीं होता, इसलिए weight नहीं लिखा।`,
  noWeightToChange: (name) => `${name} में weight नहीं होता, इसलिए कुछ नहीं बदला।`,
  nothingToChange: "बदलने के लिए पहले का कुछ नहीं है। नंबर पर टैप करके बदलो।",
  nothingToUndo: "हटाने के लिए पहले का कुछ नहीं है।",
  exerciseChanged: "बदल दिया।",
  rightExercise: "ठीक है, कौन सी exercise थी?",
  problems: {
    bad_request: "Recording नहीं खुली। फिर से बोलो।",
    login_required: "तुम्हारा login नहीं हुआ। Recording रखी है। फिर से कोशिश करो, या Me में देखो।",
    daily_limit: "अभी के लिए voice limit पूरी हो गई। Set हाथ से भरो।",
    no_speech: "सुनाई नहीं दिया। फिर से बोलो।",
    too_long: "बहुत लंबा था। एक बार में एक set बोलो।",
    not_understood: "समझ नहीं आया। दूसरे तरीके से बोलो।",
    sarvam_busy: "अभी ज़्यादा समय लग रहा है। तुम्हारी recording रखी है।",
    voice_unavailable: "Voice अभी नहीं चल रहा। Set हाथ से भरो।",
    offline: "Inko से connection नहीं हुआ। तुम्हारी recording रखी है।",
  },
  questions: {
    off_topic: "मेरा काम workout ट्रैक करना है। Set बताओ।",
    unclear: "समझ नहीं आया। दूसरे तरीके से बोलो।",
    which_exercise: "कौन सी exercise? पूरा set फिर से बोलो।",
    how_many: "कितने? पूरा set फिर से बोलो।",
    check_number: "यह नंबर सही नहीं लगता। पूरा set फिर से बोलो।",
  },
};

const te: VoiceText = {
  thinking: "అర్థం చేసుకుంటున్నా…",
  howManyReps: "ఎన్ని reps చేశావు?",
  howManyWeight: (unit) => (unit === "lb" ? "ఎన్ని పౌండ్లు?" : "ఎన్ని కిలోలు?"),
  setsDone: (n) => `${sets(n)} అయ్యాయి.`,
  spokenWeight: (n, unit) => `${n} ${unit === "lb" ? "పౌండ్లు" : "కిలోలు"}`,
  okay: "సరే.",
  restSkipped: "Rest అయిపోయింది. తర్వాతి set చెయ్యి.",
  restLeft: (seconds) => `Rest ఇంకా ${seconds} seconds ఉంది.`,
  noRest: "ఇప్పుడు rest నడవట్లేదు.",
  restHelp: "Rest కోసం “rest ఆపు” లేదా “ఇంకో 30 seconds” అని చెప్పు.",
  lastExercise: "ఇదే చివరి exercise. ఇంకొకటి చేర్చు, లేదా Finish నొక్కు.",
  firstExercise: "ఇదే మొదటి exercise.",
  injuryNoted: (areas) => `గుర్తుంచుకుంటా: ${areas} injury. దాని మీద భారం పడే exercise ఉంటే చెప్తా. తగ్గాక Me లో తీసెయ్యి.`,
  injuryCaution: (name, areas) => `జాగ్రత్త: ${name} వల్ల ${areas} మీద భారం పడొచ్చు.`,
  nextExercise: (name) => `ఇప్పుడు ${name}.`,
  handsFreeOff: "Hands-free ఆపేశాను.",
  tooNoisy: "సరిగ్గా వినిపించట్లేదు, అందుకే hands-free ఆపేశాను. మాట్లాడటానికి mic నొక్కు.",
  areas: {
    shoulder: "భుజం",
    elbow: "మోచేయి",
    wrist: "మణికట్టు",
    neck: "మెడ",
    lower_back: "నడుము",
    hip: "తుంటి",
    knee: "మోకాలు",
    ankle: "చీలమండ",
  },
  putBack: "ముందులా మార్చాను",
  removed: "తీసేశాను",
  goalWeek: (n) => `Goal ఇప్పుడు వారానికి ${n} రోజులు.`,
  goalSets: (name, n) => `${name}: ఈరోజు goal ${sets(n)}.`,
  goalDone: (name, n) => `${name}: ${sets(n)} ముందే అయ్యాయి.`,
  nothingToRepeat: "మళ్ళీ రాయడానికి ఇంకా set ఏదీ లేదు.",
  summaryWeek: (days, goal) => `ఈ వారం ${goal} లో ${days} రోజులు.`,
  summaryToday: (n, m) => `ఈరోజు ${sets(n)}, ${exercises(m)}.`,
  summaryNone: "ఇంకా workout ఏదీ లేదు. మొదటి set తో మొదలవుతుంది.",
  summaryRecord: (name) => `${name} లో కొత్త record!`,
  summaryMore: (percent) => `గత వారం ఇదే సమయం కంటే ${percent}% ఎక్కువ volume.`,
  summaryRested: (muscle, n) => `${muscle} చేసి ${n} రోజులు అయింది.`,
  daysAgo: (n) => n === 0 ? "ఈరోజు" : n === 1 ? "నిన్న" : `${n} రోజుల క్రితం`,
  times: (n) => `${n} సార్లు.`,
  beforeNow: (then, now) => `ముందు ${then}, ఇప్పుడు ${now}.`,
  nothingFound: "నీ workouts లో ఇది దొరకలేదు.",
  oneChange: "ఒకసారి ఒక మార్పు మాత్రమే చెప్పు.",
  timed: (name) => `${name} కి సమయం లెక్క. ప్రస్తుతానికి seconds చేత్తో నింపు.`,
  tooManyLogged: (name, done, wanted) => `${name}: ${sets(done)} ముందే ఉన్నాయి. ${wanted} చేయాలంటే మిగతావి తీసెయ్యి.`,
  alreadyLogged: (name, done) => `${name}: ${sets(done)} ముందే రాశాను.`,
  weightNotSaved: (name) => `${name} కి weight ఉండదు, అందుకే weight రాయలేదు.`,
  noWeightToChange: (name) => `${name} కి weight ఉండదు, అందుకే ఏమీ మార్చలేదు.`,
  nothingToChange: "మార్చడానికి ముందు చెప్పింది ఏమీ లేదు. నంబర్ మీద నొక్కి మార్చు.",
  nothingToUndo: "తీసేయడానికి ముందు చెప్పింది ఏమీ లేదు.",
  exerciseChanged: "మార్చాను.",
  rightExercise: "సరే, అది ఏ exercise?",
  problems: {
    bad_request: "Recording తెరుచుకోలేదు. మళ్ళీ చెప్పు.",
    login_required: "నీ login అవ్వలేదు. Recording ఉంచాను. మళ్ళీ ప్రయత్నించు, లేదా Me లో చూడు.",
    daily_limit: "ప్రస్తుతానికి voice limit అయిపోయింది. Set చేత్తో నింపు.",
    no_speech: "వినిపించలేదు. మళ్ళీ చెప్పు.",
    too_long: "చాలా పొడవుగా ఉంది. ఒకసారి ఒక set చెప్పు.",
    not_understood: "అర్థం కాలేదు. ఇంకోలా చెప్పు.",
    sarvam_busy: "Inko ఇప్పుడు నెమ్మదిగా ఉంది. నీ recording ఉంచాను.",
    voice_unavailable: "Voice ఇప్పుడు పనిచేయట్లేదు. Set చేత్తో నింపు.",
    offline: "Inko కి కనెక్ట్ కాలేదు. నీ recording ఉంచాను.",
  },
  questions: {
    off_topic: "నేను workouts మాత్రమే track చేస్తాను. నీ set చెప్పు.",
    unclear: "అర్థం కాలేదు. ఇంకోలా చెప్పు.",
    which_exercise: "ఏ exercise? మొత్తం set మళ్ళీ చెప్పు.",
    how_many: "ఎన్ని? మొత్తం set మళ్ళీ చెప్పు.",
    check_number: "ఈ నంబర్ సరిగ్గా అనిపించట్లేదు. మొత్తం set మళ్ళీ చెప్పు.",
  },
};

export const VOICE_TEXT: Record<ReplyLang, VoiceText> = { en, hi, te, ...MORE_VOICE_TEXT };
