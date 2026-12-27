import { EXERCISES } from "@inko/shared";

/**
 * Finds the exercise names in a sentence, however they are spaced.
 *
 * Saaras sometimes writes "Lat pull down" for "Lat pulldown". So spaces and
 * hyphens are ignored: names are compared by their letters only.
 *
 * It knows only the English names in our list, which is how Saaras writes them.
 */

const withoutHyphens = (name: string) => name.toLowerCase().replace(/\p{Pd}/gu, "");
const lettersOnly = (name: string) => withoutHyphens(name).replace(/\s/g, "");

// "latpulldown" -> { id: "lat_pulldown", listed: "Lat pulldown" }
const BY_LETTERS = new Map(
  EXERCISES.flatMap((e) => [e.name, ...e.aliases].map((listed) => [lettersOnly(listed), { id: e.id, listed }] as const)),
);

// Allows a gap between any two letters of a name, but the name must start and
// end where a word does. Longest first, so "bench press" isn't cut to "bench".
// People say names in the plural ("lateral raises", "bench presses"), so an "s" or
// "es" may follow. It's outside the first group, which holds the name itself.
const NAMES = new RegExp(
  `(?<![\\p{L}\\p{M}])(${[...BY_LETTERS.keys()]
    .sort((a, b) => b.length - a.length)
    .map((letters) => [...letters].join("[\\s\\p{Pd}]*"))
    .join("|")})(?:e?s)?(?![\\p{L}\\p{M}])`,
  "giu",
);

/** The ids of the exercises named in the sentence, in order. */
export function exercisesNamed(sentence: string): string[] {
  return [...sentence.matchAll(NAMES)].flatMap(([, name]) => BY_LETTERS.get(lettersOnly(name!))?.id ?? []);
}

/**
 * Fixes the spaces in exercise names: "Lat pull down 40 kilo" becomes "Lat
 * pulldown 40 kilo". Names that differ only by a hyphen are left alone, because
 * 105B understood "Push-ups 20, sorry 25 reps" better than "pushups 20, ...".
 *
 * This is for 105B, which was often unsure about a split name but not about the
 * listed one. The person still sees their own words.
 */
export function withListedNames(sentence: string): string {
  return sentence.replace(NAMES, (whole, said: string) => {
    const listed = BY_LETTERS.get(lettersOnly(said))?.listed ?? said;
    return withoutHyphens(listed) === withoutHyphens(said) ? whole : listed + whole.slice(said.length);
  });
}

/**
 * True if someone who names one exercise could mean the other. After an incline
 * bench set, people just say "bench", which our list reads as flat bench.
 */
export function couldMean(namedId: string, otherId: string): boolean {
  const namesOf = (id: string) => EXERCISES.filter((e) => e.id === id).flatMap((e) => [e.name, ...e.aliases].map(lettersOnly));
  return namesOf(otherId).some((other) => namesOf(namedId).some((named) => other.includes(named)));
}
