/**
 * Finds exercises the way people type them: "pull ups", "lat pull down",
 * "benchpress", "abs", "dumbell".
 *
 * Everything runs on the phone, so it works offline. The list is short (about
 * 120 names), so comparing with every name on each key press is fast enough and
 * needs no search library.
 */
import type { Exercise, MuscleGroup } from "@inko/shared";

/** Words for a whole muscle group. Only ones that fit all of its exercises: "biceps" would also bring up triceps. */
const GROUP_WORDS: Record<MuscleGroup, readonly string[]> = {
  chest: ["chest", "pecs"],
  back: ["back"],
  legs: ["legs"],
  shoulders: ["shoulders", "delts"],
  arms: ["arms"],
  core: ["core", "abs", "stomach"],
  cardio: ["cardio"],
};

/** "crunches" → "crunch", "curls" → "curl". "press" keeps its s, and so does "abs", because "ab" starts "abduction". */
function singular(word: string): string {
  if (word === "abs") return word;
  if (/(ch|sh|ss|x)es$/.test(word)) return word.slice(0, -2);
  return word.length > 2 && /[^s]s$/.test(word) ? word.slice(0, -1) : word;
}

/** The words of a name in small letters, without hyphens or plurals. Keeps every script, for people's own exercises. */
const wordsOf = (text: string) => (text.toLowerCase().replace(/['’]/g, "").match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map(singular);

/** How many letters must be added, removed, changed or swapped with their neighbour to get from one word to the other. */
function typos(a: string, b: string): number {
  let before: number[] = [];
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      next[j] = Math.min(change, row[j]! + 1, next[j - 1]! + 1);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j]!, before[j - 2]! + 1);
    }
    before = row;
    row = next;
  }
  return row[b.length]!;
}

/** Short words must be right, because one wrong letter in "row" makes another word. */
const allowed = (word: string) => (word.length < 4 ? 0 : word.length < 8 ? 1 : 2);
const nearly = (typed: string, word: string) => typos(typed, word) <= allowed(typed);

const NO_MATCH = 9;

/** How well an exercise fits what was typed. Lower is better. */
function rank(typed: readonly string[], e: Exercise): number {
  const names = [e.name, ...e.aliases].map(wordsOf);
  const joined = names.map((n) => n.join(""));
  const query = typed.join("");
  // Joined together, so "pull down", "pull-down" and "pulldown" are the same.
  if (joined.includes(query)) return 0;
  if (joined.some((n) => n.startsWith(query))) return 1;

  const has = (words: readonly string[]) => typed.every((t) => words.some((w) => w.startsWith(t)));
  if (names.some(has)) return 2;
  // Three letters or fewer are in the middle of too many names: "ab" is in "cable".
  if (query.length > 3 && joined.some((n) => n.includes(query))) return 3;

  const words = [...names.flat(), ...GROUP_WORDS[e.muscleGroup].map(singular)];
  if (has(words)) return 4;

  if (joined.some((n) => nearly(query, n)) || names.some((n) => typed.every((t) => n.some((w) => w.startsWith(t) || nearly(t, w))))) return 5;
  return NO_MATCH;
}

const MISSPELLED = 5;

/**
 * The exercises that fit, best first. Exercises that fit equally well keep their order.
 *
 * Misspelled matches show only when nothing else fits, so a correct word never
 * brings up a different exercise that is spelled almost the same.
 */
export function findExercises(query: string, list: readonly Exercise[]): Exercise[] {
  const typed = wordsOf(query);
  if (typed.length === 0) return query.trim() ? [] : [...list];
  const found = list.map((e) => ({ e, rank: rank(typed, e) })).filter((x) => x.rank < NO_MATCH);
  const exact = found.filter((x) => x.rank < MISSPELLED);
  return (exact.length ? exact : found).sort((a, b) => a.rank - b.rank).map((x) => x.e);
}
