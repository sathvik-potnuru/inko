import { describe, expect, it } from "vitest";
import { audienceName, hasAll, hasPerson, peopleIn, spacesOf, stillThere, toggleAll, togglePerson } from "../src/lib/audience";
import type { Space, SpaceKind } from "../src/lib/spaces";

const member = (id: string, me = false) => ({ id, name: id, me, owner: me, sharing: true });
const space = (id: string, kind: SpaceKind, people: string[], sharing = true): Space => ({ id, kind, name: id, invite_code: "", mine: true, sharing, members: [member("me", true), ...people.map((p) => member(p))] });
const gym = space("Gym", "friends", ["Ravi", "Zoya"]);
const home = space("Home", "family", ["Meena", "Ravi"]);
const off = space("Off", "friends", ["Quin"], false);
const all = [gym, home, off];

describe("who can be picked", () => {
  it("lists each person once, never yourself, and only where workouts are shared", () => {
    expect(peopleIn(spacesOf(all)).map((p) => [p.name, p.where])).toEqual([["Meena", "Home"], ["Ravi", "Gym, Home"], ["Zoya", "Gym"]]);
    expect(peopleIn(spacesOf(all, "friends")).map((p) => p.name)).toEqual(["Ravi", "Zoya"]);
  });
});

describe("picking", () => {
  it("picks one person, and goes back to everyone without any", () => {
    const one = togglePerson(null, "Zoya", all);
    expect(one).toEqual({ spaces: [], people: ["Zoya"] });
    expect(togglePerson(one, "Zoya", all)).toBeNull();
  });

  it("picks a whole group, and taking one person out keeps the others", () => {
    const family = toggleAll({ spaces: [], people: ["Meena", "Zoya"] }, spacesOf(all, "family"));
    expect(family).toEqual({ spaces: ["Home"], people: ["Zoya"] });
    expect(hasAll(family, [home])).toBe(true);
    expect(hasPerson(family, "Meena", all)).toBe(true);
    expect(togglePerson(family, "Meena", all)).toEqual({ spaces: [], people: ["Zoya", "Ravi"] });
    expect(toggleAll(family, [home])).toEqual({ spaces: [], people: ["Zoya"] });
  });

  it("takes someone out of every group they're in", () => {
    const both = toggleAll(toggleAll(null, [gym]), [home]);
    const without = togglePerson(both, "Ravi", all);
    expect(hasPerson(without, "Ravi", all)).toBe(false);
    expect(without!.people.sort()).toEqual(["Meena", "Zoya"]);
  });

  it("drops people and spaces that are gone", () => {
    expect(stillThere({ spaces: ["Gym", "Off", "x"], people: ["Meena", "gone"] }, all)).toEqual({ spaces: ["Gym"], people: ["Meena"] });
    expect(stillThere({ spaces: ["x"], people: [] }, all)).toBeNull();
  });
});

it("names who a post is for", () => {
  expect(audienceName(undefined, all)).toBe("everyone in your spaces");
  expect(audienceName({ spaces: ["Home"], people: ["Zoya"] }, all)).toBe("all family and Zoya");
  expect(audienceName({ spaces: ["Gym"], people: [] }, [...all, space("Work", "friends", [])])).toBe("Gym");
  expect(audienceName({ spaces: [], people: ["Ravi", "Zoya", "Meena", "Quin"] }, all)).toBe("Ravi, Zoya and 2 others");
  expect(audienceName({ spaces: ["left"], people: [] }, [])).toBe("the people you picked");
});
