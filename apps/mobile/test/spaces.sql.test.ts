/** Who can see whose workouts. Runs the real migrations on a real Postgres. */
import { beforeEach, describe, expect, it } from "vitest";
import { testDatabase } from "./database";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [ASHA, RAVI, STRANGER] = [uuid(1), uuid(2), uuid(3)] as const;
let t: Awaited<ReturnType<typeof testDatabase>>;
let n = 100;

const minutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
const workout = (name: string, ended = 1, exercise = "back_squat") => ({
  id: uuid(++n), routine_id: null, name, notes: "secret note", started_at: minutes(ended - 40), ended_at: minutes(ended), goal_sets: null,
  exercises: [{
    id: uuid(++n), exercise_id: exercise, rest_seconds: 60, notes: "secret too",
    sets: [
      { id: uuid(++n), type: "warmup", weight_kg: 90, reps: 1, seconds: null, done: true },
      { id: uuid(++n), type: "normal", weight_kg: 80, reps: 5, seconds: null, done: true },
      { id: uuid(++n), type: "normal", weight_kg: 60, reps: 8, seconds: null, done: true },
      { id: uuid(++n), type: "normal", weight_kg: 200, reps: 8, seconds: null, done: false },
    ],
  }],
});
const save = (who: string, w: ReturnType<typeof workout>) => t.rpc(who, "save_workout", { p: w });
const feed = async (who: string) => (await t.rpc<any[]>(who, "spaces_feed")).map((w) => w.name);
const spaces = (who: string) => t.rpc<any[]>(who, "my_spaces");
const create = (who: string, share = true, kind = "family") => t.rpc<string>(who, "create_space", { p_kind: kind, p_name: "Home", p_share: share });
const code = async (who: string) => (await spaces(who))[0].invite_code as string;

beforeEach(async () => {
  t = await testDatabase();
  await t.addPerson(ASHA, "Asha");
  await t.addPerson(RAVI, "Ravi");
  await t.addPerson(STRANGER, "Stranger");
});

it("shows each member the others' workouts, and strangers nothing", async () => {
  await create(ASHA);
  await t.rpc(RAVI, "join_space", { p_code: (await code(ASHA)).toLowerCase().replace(/(.{4})/g, "$1-"), p_share: true });
  await save(ASHA, workout("Asha legs", 1));
  await save(RAVI, workout("Ravi push", 2));
  await save(STRANGER, workout("Hidden", 3));
  expect(await feed(ASHA)).toEqual(["Ravi push", "Asha legs"]);
  expect(await feed(RAVI)).toEqual(["Ravi push", "Asha legs"]);
  expect(await feed(STRANGER)).toEqual([]);
  expect(await spaces(STRANGER)).toEqual([]);
});

it("gives a summary without notes or sets that weren't done", async () => {
  await create(ASHA);
  await save(ASHA, workout("Legs"));
  const all = await t.rpc<any[]>(ASHA, "spaces_feed");
  expect(all[0]).toMatchObject({ person: "Asha", me: true, exercises: [{ exercise_id: "back_squat", sets: 3, volume_kg: 970, best: { weight_kg: 80, reps: 5 } }] });
  expect(JSON.stringify(all)).not.toContain("secret");
});

it("names exercises someone made", async () => {
  await t.as(ASHA, "update profiles set custom_exercises = $1", [JSON.stringify([{ id: "custom_1", name: "Sled push" }])]);
  await create(ASHA);
  await save(ASHA, workout("Sled", 1, "custom_1"));
  expect((await t.rpc<any[]>(ASHA, "spaces_feed"))[0].exercises[0].custom_name).toBe("Sled push");
});

it("shares only workouts finished after joining, and nothing when sharing is off", async () => {
  await save(ASHA, workout("Before", -60));
  const id = await create(ASHA);
  await t.rpc(RAVI, "join_space", { p_code: await code(ASHA), p_share: false });
  await save(ASHA, workout("After"));
  await save(RAVI, workout("Private"));
  expect(await feed(RAVI)).toEqual(["After"]);

  await t.rpc(ASHA, "set_sharing", { p_space: id, p_share: false });
  expect(await feed(RAVI)).toEqual([]);
  // Done while it was off, so it stays private when it's on again.
  await save(ASHA, workout("While off", -0.01));
  await t.rpc(ASHA, "set_sharing", { p_space: id, p_share: true });
  await save(ASHA, workout("On again", 5));
  expect(await feed(RAVI)).toEqual(expect.arrayContaining(["On again"]));
  expect(await feed(RAVI)).not.toContain("While off");
});

it("shows a workout once when two people share two spaces", async () => {
  await create(ASHA);
  await create(ASHA, true, "friends");
  for (const s of await spaces(ASHA)) await t.rpc(RAVI, "join_space", { p_code: s.invite_code, p_share: true });
  await save(ASHA, workout("Once"));
  const all = await t.rpc<any[]>(RAVI, "spaces_feed");
  expect(all).toHaveLength(1);
  expect(all[0].space_ids).toHaveLength(2);
});

it("can show one space, but only to its members", async () => {
  const family = await create(ASHA);
  const friends = await create(ASHA, false, "friends");
  await save(ASHA, workout("For family"));
  const one = async (who: string, id: string) => (await t.rpc<any[]>(who, "spaces_feed", { p_space: id })).map((w) => w.name);
  expect(await one(ASHA, family)).toEqual(["For family"]);
  expect(await one(ASHA, friends)).toEqual([]);
  expect(await one(STRANGER, family)).toEqual([]);
});

it("pages back with the last workout's time", async () => {
  await create(ASHA);
  for (let i = 1; i <= 32; i++) await save(ASHA, workout(`W${i}`, i));
  const first = await t.rpc<any[]>(ASHA, "spaces_feed");
  expect(first).toHaveLength(30);
  const older = await t.rpc<any[]>(ASHA, "spaces_feed", { p_before: first.at(-1).ended_at });
  expect(older.map((w) => w.name)).toEqual(["W2", "W1"]);
});

describe("leaving", () => {
  let id: string;
  beforeEach(async () => {
    id = await create(ASHA);
    await t.rpc(RAVI, "join_space", { p_code: await code(ASHA), p_share: true });
    await save(ASHA, workout("Asha's"));
    await save(RAVI, workout("Ravi's"));
  });

  it("hides both ways, and passes the space on", async () => {
    await t.rpc(ASHA, "leave_space", { p_space: id });
    expect(await feed(ASHA)).toEqual([]);
    expect(await feed(RAVI)).toEqual(["Ravi's"]);
    expect((await spaces(RAVI))[0]).toMatchObject({ mine: true, members: [{ name: "Ravi", owner: true }] });
    await t.rpc(RAVI, "leave_all_spaces");
    expect((await t.db.query("select * from spaces")).rows).toEqual([]);
  });

  it("lets only the owner remove someone, and the old code stops working", async () => {
    const old = await code(ASHA);
    await expect(t.rpc(RAVI, "remove_member", { p_space: id, p_user: ASHA })).rejects.toThrow("not_the_owner");
    await expect(t.rpc(RAVI, "renew_invite", { p_space: id })).rejects.toThrow("not_the_owner");
    await t.rpc(ASHA, "remove_member", { p_space: id, p_user: RAVI });
    expect(await feed(RAVI)).toEqual([]);
    await expect(t.rpc(RAVI, "join_space", { p_code: old, p_share: true })).rejects.toThrow("wrong_code");
  });
});

describe("staying out", () => {
  it("refuses wrong codes and people who aren't members", async () => {
    const id = await create(ASHA);
    await expect(t.rpc(RAVI, "join_space", { p_code: "000000000000", p_share: true })).rejects.toThrow("wrong_code");
    await expect(t.rpc(RAVI, "join_space", { p_code: "", p_share: true })).rejects.toThrow("wrong_code");
    await expect(t.rpc(RAVI, "set_sharing", { p_space: id, p_share: true })).rejects.toThrow("not_a_member");
    // Leaving a space you aren't in does nothing to it.
    await t.rpc(RAVI, "leave_space", { p_space: id });
    expect(await spaces(ASHA)).toHaveLength(1);
  });

  it("keeps the tables and helpers out of reach", async () => {
    const id = await create(ASHA);
    expect(await t.as(RAVI, "select * from spaces")).toEqual([]);
    expect(await t.as(ASHA, "select * from space_members")).toEqual([]);
    await expect(t.as(RAVI, "insert into space_members (space_id, user_id) values ($1, $2)", [id, RAVI])).rejects.toThrow();
    await expect(t.rpc(RAVI, "add_me", { p_space: id, p_share: true })).rejects.toThrow("permission denied");
    await expect(t.rpc(RAVI, "drop_member", { p_space: id, p_user: ASHA })).rejects.toThrow("permission denied");
    for (const name of ["my_spaces", "spaces_feed", "leave_all_spaces"]) await expect(t.rpc(null, name)).rejects.toThrow("permission denied");
    // Being in a space doesn't open the workouts themselves.
    await t.rpc(RAVI, "join_space", { p_code: await code(ASHA), p_share: true });
    await save(ASHA, workout("Asha's"));
    expect(await t.as(RAVI, "select * from workouts")).toEqual([]);
  });

  it("limits how many spaces a person has", async () => {
    for (let i = 0; i < 10; i++) await create(ASHA);
    await expect(create(ASHA)).rejects.toThrow("too_many_spaces");
    expect((await t.db.query("select * from spaces")).rows).toHaveLength(10);
  });
});
