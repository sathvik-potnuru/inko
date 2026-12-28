import type { CommandContext } from "@inko/shared";
import { numbersSaid } from "./numbers";
import { VALUE_OF } from "./numberWords";
import type { RawAction } from "./tools";

/**
 * Checks each number against the word beside it.
 *
 * 105B sometimes reads "12 kilos, 8 reps" as 8 kg and 12 reps. Both numbers were
 * said, so the other checks accept them. But the person told us which is which, so
 * here we believe their words over the model.
 */

const KG = "kilos?|kgs?|kilograms?|किलो|किलोग्राम|కిలో|కిలోలు|கிலோ|ಕಿಲೋ|കിലോ|কেজি|কিলো|કિલો|ਕਿਲੋ|କିଲୋ";
const LB = "lbs?|pounds?|पाउंड|పౌండ్లు|పౌండ్";
const SAYS_LB = new RegExp(`(?<![\\p{L}\\p{M}])(?:${LB})(?![\\p{L}\\p{M}])`, "iu");
const WEIGHT = new RegExp(`^(?:${KG}|${LB})$`, "u");
const REPS = /^(?:reps?|counts?|times|baar|रेप्स|रेप|रैप्स|बार|రెప్స్|ரெப்ஸ்|ರೆಪ್ಸ್)$/u;

/** "3 sets" and "3 sets of 10". */
const SETS = /^(?:sets?|सेट|सेट्स|సెట్|సెట్లు|செட்|ಸೆಟ್|സെറ്റ്|সেট|સેટ|ਸੈੱਟ|ସେଟ୍)$/u;

const SET_NUMBER = /(?<![\p{L}\p{M}])set\s+(?:number\s+)?([\p{L}\p{M}\p{Nd}]+)/giu;
/** "Second set" and its like, in order from the first. */
const NTH = ["first|pehla|पहला|మొదటి", "second|2nd|doosra|dusra|दूसरा|రెండో|రెండవ", "third|3rd|teesra|तीसरा|మూడో|మూడవ", "fourth|4th|chautha|चौथा|నాలుగో", "fifth|5th|paanchva|पांचवां|ఐదో", "sixth|6th|chhatha|छठा|ఆరో"];

export const isUnit = (word = "") => WEIGHT.test(word) || REPS.test(word);
export const isNumber = (word = "") => /^\p{Nd}/u.test(word) || VALUE_OF.has(word);

interface Tagged {
  weight: Set<number>;
  reps: Set<number>;
  /** How many sets: the 3 in "3 sets". */
  sets: Set<number>;
}

/**
 * Finds the numbers said right before "kilo", "reps" or "sets". In "3 sets of 10", the 10
 * is the reps, though nobody says "reps".
 *
 * It is careful: "sixty two kilo" (more than one word) and "kilo 60, reps 10" (the
 * unit first) give nothing, and then the model's answer stands.
 */
function tagged(sentence: string): Tagged {
  const words = sentence.normalize("NFC").toLowerCase().match(/\p{Nd}+(?:\.\p{Nd}+)?|[\p{L}\p{M}]+|[,.;]/gu) ?? [];
  const found: Tagged = { weight: new Set(), reps: new Set(), sets: new Set() };
  words.forEach((word, i) => {
    const before = words[i - 1];
    const earlier = words[i - 2];
    if (isNumber(word) && before === "of" && SETS.test(earlier ?? "")) {
      const after = words[i + 1];
      // Not "3 sets of 60 kilo", nor the first word of "3 sets of twenty five".
      const goesOn = !/^\p{Nd}/u.test(word) && isNumber(after);
      const [value] = numbersSaid(word);
      if (!WEIGHT.test(after ?? "") && !goesOn && after !== "point" && value !== undefined) found.reps.add(value);
      return;
    }
    if (SETS.test(word) && isNumber(before) && !isNumber(earlier)) {
      const [value] = numbersSaid(before!);
      if (value !== undefined) found.sets.add(value);
      return;
    }
    if (!isUnit(word) || !isNumber(before)) return;
    if (isUnit(earlier) && !isNumber(words[i - 3])) return; // "kilo 60 reps 10"
    // Part of a longer number, such as "sixty two" or "12 and a half".
    if (!/^\p{Nd}/u.test(before!) && earlier !== undefined && !/^[,.;]$/.test(earlier) && !isUnit(earlier)) {
      if (isNumber(earlier) || /^(?:and|a|point|saadhe|sadhe|साढ़े|साढे)$/u.test(earlier)) return;
    }
    if (earlier === "point") return;
    const [value] = numbersSaid(before!);
    if (value !== undefined) (WEIGHT.test(word) ? found.weight : found.reps).add(value);
  });
  return found;
}

/**
 * True if the sentence has one number of reps, with one weight, one number of sets or both,
 * and no other number. Then it can only be one entry, however 105B split it.
 */
function saysOneEntry(sentence: string, { weight, reps, sets }: Tagged): boolean {
  const oneEach = weight.size <= 1 && reps.size === 1 && sets.size <= 1 && weight.size + sets.size > 0;
  return oneEach && numbersSaid(sentence).length === weight.size + reps.size + sets.size;
}

/** True if the person said which unit they meant. If not, it's the one they chose in Me. */
export function saysUnit(sentence: string): boolean {
  return (sentence.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? []).some((word) => WEIGHT.test(word));
}

/**
 * Puts weight and reps where the person said they belong.
 *
 * @param asked what Inko just asked for. A bare "12" is the answer to that
 * @returns the corrected actions, or null if a number still sits in the wrong place
 */
export function withUnitsAsSaid(raw: RawAction[], sentence: string, asked: CommandContext["inko_just_asked"]): RawAction[] | null {
  const { weight, reps, sets } = tagged(sentence);
  const onlyWeight = (n: number | null) => n !== null && weight.has(n) && !reps.has(n);
  const onlyReps = (n: number | null) => n !== null && reps.has(n) && !weight.has(n);
  let wrong = false;

  const place = <T extends { reps: number | null; weight: number | null }>(numbers: T): T => {
    let result = numbers;
    const mayMove = (n: number | null, other: number | null) => other === null || other === n;
    if (onlyWeight(result.reps) && (onlyReps(result.weight) || mayMove(result.reps, result.weight))) {
      result = { ...result, weight: result.reps, reps: onlyReps(result.weight) ? result.weight : null };
    } else if (onlyReps(result.weight) && mayMove(result.weight, result.reps)) {
      result = { ...result, reps: result.weight, weight: null };
    }
    if (onlyWeight(result.reps) || onlyReps(result.weight)) wrong = true;
    return result;
  };

  // "3 sets of 10" sometimes comes back as two calls, "3 sets" and "10 reps". For the same
  // exercise and with one of each number said, they are the same sets.
  const [head] = raw;
  const isOneLog =
    head?.type === "log_sets" &&
    raw.every((action) => action.type === "log_sets" && action.exercise_id === head.exercise_id && action.mode === head.mode);

  const placed = (isOneLog && saysOneEntry(sentence, { weight, reps, sets }) ? [head] : raw).map((action): RawAction => {
    if (action.type === "fix_last") {
      const fix = place(action);
      if (asked === "weight" && fix.weight === null && fix.reps !== null && !reps.has(fix.reps)) return { ...fix, weight: fix.reps, reps: null };
      if (asked === "reps" && fix.reps === null && fix.weight !== null && !saysUnit(sentence)) return { ...fix, reps: fix.weight, weight: null };
      return fix;
    }
    if (action.type !== "log_sets") return action;
    // The model once made two sets of "12 kilos, 8 reps": 12 reps and 8 reps. With only
    // one of each in the whole sentence, it can't be anything but one set. In "3 sets of
    // 10, 12 kilo" it once took the 10 for a weight, and there the 3 is how many.
    const [kilos] = weight;
    const [count] = reps;
    const [howMany] = sets;
    if (isOneLog && saysOneEntry(sentence, { weight, reps, sets })) {
      // From their word: 105B sometimes leaves the unit out, and pounds would be saved as kilos.
      const unit = SAYS_LB.test(sentence.normalize("NFC")) ? "lb" : "kg";
      return { ...action, groups: [{ sets: howMany ?? 1, reps: count!, weight: kilos ?? null, unit: kilos === undefined ? null : unit }] };
    }
    return { ...action, groups: action.groups.map(place) };
  });
  return wrong ? null : placed;
}

/**
 * Leaves out "set 2" when it only says which set this is: "12 kilos, 8 reps, set 2",
 * or "second set, 12 kilos, 8 reps".
 * The model reads that 2 as two sets.
 *
 * Only the number of the set that comes next is left out. Any other number may be a
 * count, because people also say "bench 60 kilo, set 3" for three sets.
 *
 * @param done how many sets of this exercise are ticked
 */
export function withoutSetNumber(sentence: string, done: number): string {
  if (done === 0) return sentence;
  const nth = NTH[done];
  const named = nth ? sentence.replace(new RegExp(`(?<![\\p{L}\\p{M}\\p{Nd}])(?:${nth})\\s+(?:set|सेट|సెట్)(?![\\p{L}\\p{M}])`, "giu"), "") : sentence;
  if (named !== sentence) return named.replace(/^[\s,.]+|[\s,]+(?=\.?$)/g, "") || sentence;
  const cleaned = sentence.replace(SET_NUMBER, (all: string, number: string, at: number) => {
    const before = sentence.slice(0, at).match(/[\p{L}\p{M}\p{Nd}]+(?=[\s-]*$)/u)?.[0] ?? "";
    const after = sentence.slice(at + all.length).match(/^\s*([\p{L}\p{M}]+|×)/u)?.[1]?.toLowerCase() ?? "";
    // "3 set 10 reps" is three sets of ten.
    const isCount = isNumber(before.toLowerCase()) || isUnit(after) || ["x", "×", "of"].includes(after);
    return !isCount && numbersSaid(number).at(-1) === done + 1 ? "" : all;
  });
  return cleaned.replace(/^[\s,.]+|[\s,]+(?=\.?$)/g, "") || sentence;
}
