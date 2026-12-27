import { HALF, HALF_MORE, POINT, SIDES, VALUE_OF } from "./numberWords";

/**
 * Finds the numbers a person actually said.
 *
 * check.ts uses this to stop the model from inventing a weight. Saaras usually
 * writes digits, but typed text and some speech have words like "saath".
 *
 * The words are in numberWords.ts. One we don't know is treated as "not said":
 * Inko asks for reps, and leaves a weight empty. It never saves a guess.
 */

/**
 * Turns digits from any Indian script into 0-9, for example "६०" into "60".
 * In Unicode, the zero of each of these scripts sits at a position ending in 6.
 */
function toAsciiDigits(text: string): string {
  return text.replace(/[\u0966-\u0d6f]/g, (char) =>
    /\p{Nd}/u.test(char) ? String((char.charCodeAt(0) - 6) % 16) : char,
  );
}

/**
 * Reads what follows a number: "and a half" or "point five".
 *
 * @param rest the words after the number
 * @returns what to add to it. "Point two five" gives 0.2 and 0.25, because the second
 *   word may already be the next number. Empty if nothing belongs to it
 */
function fractionsAfter(rest: string[]): number[] {
  const skipped = rest.findIndex((word) => word !== "and" && word !== "a");
  if (HALF.has(rest[skipped] ?? "")) return [0.5];
  if (!POINT.has(rest[0] ?? "")) return [];
  const digits = rest.slice(1, 3).map((word) => (/^\d+$/.test(word) ? word : String(VALUE_OF.get(word) ?? "")));
  const first = digits[0];
  // A half can't come after "point", and neither can a number that has its own.
  if (!first || !/^\d+$/.test(first)) return [];
  const second = first.length === 1 && /^\d$/.test(digits[1] ?? "") ? [Number(`0.${first}${digits[1]}`)] : [];
  return [Number(`0.${first}`), ...second];
}

/**
 * @param text the sentence, in any script
 * @returns every number that could be read from it, once per time it was said.
 *   "ek sau bees" gives 1, 100, 20 and 120. Extra readings are fine, because
 *   this only answers "was it said?" But "twelve and a half" doesn't give 12, or
 *   a model that forgot the half would be believed.
 */
export function numbersSaid(text: string): number[] {
  const clean = toAsciiDigits(text.normalize("NFC").toLowerCase())
    .replace(/½/g, " and a half ")
    // Saaras sometimes writes "fortyfive" as one word.
    .replace(/(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?=\p{L})/gu, "$1 ");
  const words = clean.match(/\d+(?:\.\d+)?|[\p{L}\p{M}]+/gu) ?? [];
  const found: number[] = [];

  /** Adds a number that ends just before `next`, with its half or decimals if it has them. */
  const add = (value: number, next: number, halfMore: boolean) => {
    const fractions = halfMore ? [0.5] : fractionsAfter(words.slice(next));
    // Rounded, because 62 + 0.3 isn't exactly 62.3 on a computer.
    if (fractions.length === 0) found.push(value);
    else for (const fraction of fractions) found.push(Math.round((value + fraction) * 100) / 100);
  };

  words.forEach((word, start) => {
    // These digits belong to the number before them, as in "62 point 5".
    if (POINT.has(words[start - 1] ?? "") && start > 1) return;
    const halfMore = HALF_MORE.has(words[start - 1] ?? "");
    if (/^\d/.test(word)) return add(Number(word), start + 1, halfMore);
    if (word === "single" && SIDES.has(words[start + 1] ?? "")) return;

    // Read on from each word, joining "sixty two" or "ek sau bees" as we go.
    let total = 0;
    for (let i = start; i < words.length; i++) {
      if (words[i] === "and" && i > start) continue;
      const value = VALUE_OF.get(words[i]!);
      if (value === undefined) break;
      if (total === 0) total = value;
      else if (value === 100 && total < 10) total *= 100;
      else if (total % 100 === 0 && value < 100) total += value;
      else if (total % 10 === 0 && total % 100 >= 20 && value < 10) total += value;
      else break;
      add(total, i + 1, halfMore);
    }
  });
  return found;
}
