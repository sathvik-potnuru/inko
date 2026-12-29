/** Who a post is for. The database enforces it (`..._post_audience.sql`); this is only about choosing and naming it. */
import type { Member, Space, SpaceKind } from "./spaces";

/** Whole spaces and single people, by id. Null is Community: everyone in the person's spaces. Never both empty. */
export type Audience = { spaces: string[]; people: string[] } | null;

const others = (space: Space): Member[] => space.members.filter((m) => !m.me);
/** A post can only be seen where its workout is, so only spaces the person shares in count. */
export const spacesOf = (spaces: readonly Space[], kind?: SpaceKind): Space[] => spaces.filter((x) => x.sharing && (!kind || x.kind === kind));

export interface Person {
  id: string;
  name: string;
  /** The names of the spaces they're in, for two people with the same name. */
  where: string;
}

/** The people in these spaces, each once, by name. */
export function peopleIn(spaces: readonly Space[]): Person[] {
  const all = new Map<string, Person>();
  for (const x of spaces)
    for (const m of others(x)) {
      const had = all.get(m.id);
      all.set(m.id, { id: m.id, name: m.name || "Someone", where: had ? `${had.where}, ${x.name}` : x.name });
    }
  return [...all.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const clean = (spaces: string[], people: string[]): Audience => (spaces.length || people.length ? { spaces, people } : null);

export const hasAll = (to: Audience, group: readonly Space[]): boolean => !!to && group.length > 0 && group.every((x) => to.spaces.includes(x.id));
export const hasPerson = (to: Audience, id: string, spaces: readonly Space[]): boolean =>
  !!to && (to.people.includes(id) || spaces.some((x) => to.spaces.includes(x.id) && x.members.some((m) => m.id === id)));

/** "Post to all" of a group, on or off. */
export function toggleAll(to: Audience, group: readonly Space[]): Audience {
  const ids = group.map((x) => x.id);
  const rest = (to?.spaces ?? []).filter((id) => !ids.includes(id));
  const inside = new Set(peopleIn(group).map((p) => p.id));
  // Its people are covered by the whole group now, or no longer wanted.
  const people = (to?.people ?? []).filter((id) => !inside.has(id));
  return hasAll(to, group) ? clean(rest, people) : clean([...rest, ...ids], people);
}

/** One person, on or off. Taking someone out of a whole group leaves the rest of it. */
export function togglePerson(to: Audience, id: string, spaces: readonly Space[]): Audience {
  if (!hasPerson(to, id, spaces)) return clean(to?.spaces ?? [], [...(to?.people ?? []), id]);
  const broken = spaces.filter((x) => to!.spaces.includes(x.id) && x.members.some((m) => m.id === id));
  const kept = to!.spaces.filter((s) => !broken.some((x) => x.id === s));
  const people = new Set([...to!.people, ...broken.flatMap((x) => others(x).map((m) => m.id))]);
  people.delete(id);
  return clean(kept, [...people]);
}

/** Drops spaces and people that are gone since they were picked. */
export function stillThere(to: Audience, spaces: readonly Space[]): Audience {
  const open = spacesOf(spaces);
  const known = new Set(peopleIn(open).map((p) => p.id));
  return to && clean(to.spaces.filter((id) => open.some((x) => x.id === id)), to.people.filter((id) => known.has(id)));
}

export const countPeople = (n: number): string => (n === 0 ? "Only you so far" : n === 1 ? "1 person" : `${n} people`);

const KIND_NAME: Record<SpaceKind, string> = { friends: "all close friends", family: "all family" };

/** "all family and Ravi", or "everyone in your spaces". */
export function audienceName(to: Audience | undefined, spaces: readonly Space[]): string {
  if (!to) return "everyone in your spaces";
  const left = new Set(to.spaces);
  const names: string[] = [];
  for (const kind of ["friends", "family"] as const) {
    const group = spacesOf(spaces, kind);
    if (!hasAll(to, group)) continue;
    names.push(KIND_NAME[kind]);
    group.forEach((x) => left.delete(x.id));
  }
  names.push(...[...left].flatMap((id) => spaces.find((x) => x.id === id)?.name ?? []));
  const people = peopleIn(spaces);
  names.push(...to.people.flatMap((id) => people.find((p) => p.id === id)?.name ?? []));
  // Spaces that aren't loaded, or people who left.
  if (names.length === 0) return "the people you picked";
  if (names.length > 3) return `${names.slice(0, 2).join(", ")} and ${names.length - 2} others`;
  return names.length === 1 ? names[0]! : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
