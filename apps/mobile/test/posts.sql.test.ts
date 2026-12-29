/** Who can see posts and their photos. Runs the real migrations on a real Postgres. */
import { beforeEach, describe, expect, it } from "vitest";
import { testDatabase } from "./database";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [ASHA, RAVI, STRANGER] = [uuid(1), uuid(2), uuid(3)] as const;
let t: Awaited<ReturnType<typeof testDatabase>>;
let space: string;
let n = 100;

const minutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
async function train(who: string, ended = 1, kg = 60, type = "normal", exercise = "back_squat"): Promise<string> {
  const id = uuid(++n);
  await t.rpc(who, "save_workout", { p: {
    id, routine_id: null, name: "Legs", notes: "secret", started_at: minutes(ended - 40), ended_at: minutes(ended), goal_sets: null,
    exercises: [{ id: uuid(++n), exercise_id: exercise, rest_seconds: 60, notes: "secret", sets: [{ id: uuid(++n), type, weight_kg: kg, reps: 5, seconds: null, done: true }] }],
  } });
  return id;
}
const photo = (who: string, workout: string) => `${who}/${workout}/p-0.jpg`;
const upload = (who: string, name: string) => t.as(who, "insert into storage.objects (bucket_id, name) values ('posts', $1)", [name]);
const post = (who: string, workout: string, photos: string[]) => t.as(who, "insert into posts (workout_id, caption, photos) values ($1, 'Felt strong', $2)", [workout, photos]);
async function share(who: string): Promise<string> {
  const id = await train(who);
  await upload(who, photo(who, id));
  await post(who, id, [photo(who, id)]);
  return id;
}
const posts = (who: string, ...ids: string[]) => t.as<{ r: any[] }>(who, "select space_posts($1::uuid[]) as r", [ids]).then((rows) => rows[0]!.r);
const photos = (who: string | null) => t.as<{ name: string }>(who, "select name from storage.objects").then((rows) => rows.map((r) => r.name));

beforeEach(async () => {
  t = await testDatabase();
  await t.addPerson(ASHA, "Asha");
  await t.addPerson(RAVI, "Ravi");
  await t.addPerson(STRANGER, "Stranger");
  space = await t.rpc<string>(ASHA, "create_space", { p_kind: "friends", p_name: "Gym", p_share: true });
  const [mine] = await t.rpc<any[]>(ASHA, "my_spaces");
  await t.rpc(RAVI, "join_space", { p_code: mine.invite_code, p_share: true });
});

describe("posts", () => {
  it("shows a post and its photos to the space, and nothing to anyone else", async () => {
    const id = await share(ASHA);
    const seen = [{ workout_id: id, caption: "Felt strong", photos: [photo(ASHA, id)] }];
    expect(await posts(RAVI, id)).toEqual(seen);
    expect(await posts(ASHA, id)).toEqual(seen);
    expect(await photos(RAVI)).toEqual([photo(ASHA, id)]);
    // Even with the exact address.
    expect(await posts(STRANGER, id)).toEqual([]);
    expect(await photos(STRANGER)).toEqual([]);
    expect(await photos(null)).toEqual([]);
    expect(await t.as(STRANGER, "select * from posts")).toEqual([]);
  });

  it("hides them as soon as sharing is off, or the person leaves", async () => {
    const id = await share(ASHA);
    await t.rpc(ASHA, "set_sharing", { p_space: space, p_share: false });
    expect([await posts(RAVI, id), await photos(RAVI)]).toEqual([[], []]);
    await t.rpc(RAVI, "leave_space", { p_space: space });
    expect(await photos(RAVI)).toEqual([]);
    expect(await photos(ASHA)).toHaveLength(1);
  });

  it("keeps a post about a workout from before joining private", async () => {
    const id = await train(ASHA, -60);
    await upload(ASHA, photo(ASHA, id));
    await post(ASHA, id, [photo(ASHA, id)]);
    expect([await posts(RAVI, id), await photos(RAVI)]).toEqual([[], []]);
  });

  it("reaches only the spaces it's for, with its photos", async () => {
    const family = await t.rpc<string>(ASHA, "create_space", { p_kind: "family", p_name: "Home", p_share: true });
    const [{ invite_code }] = (await t.rpc(ASHA, "my_spaces")).filter((s: any) => s.id === family);
    await t.rpc(STRANGER, "join_space", { p_code: invite_code, p_share: false });
    const id = await share(ASHA);
    const see = async () => [(await posts(RAVI, id)).length, (await photos(RAVI)).length, (await posts(STRANGER, id)).length, (await photos(STRANGER)).length];
    const aim = (spaces: string[] | null) => t.as(ASHA, "update posts set spaces = $2 where workout_id = $1", [id, spaces]);
    expect(await see()).toEqual([1, 1, 1, 1]);
    await aim([family]);
    expect(await see()).toEqual([0, 0, 1, 1]);
    // The workout itself still follows each space's own switch.
    expect(await t.rpc(RAVI, "spaces_feed")).toHaveLength(1);
    await aim([space, family]);
    expect(await see()).toEqual([1, 1, 1, 1]);
    await aim(null);
    expect(await see()).toEqual([1, 1, 1, 1]);
    await expect(aim([])).rejects.toThrow(/check constraint/);
    // A space Asha isn't in shows nothing, even if she names it.
    await t.rpc(ASHA, "leave_space", { p_space: family });
    await aim([family]);
    expect(await see()).toEqual([0, 0, 0, 0]);
  });

  it("reaches only the people it's for, and only if they share a space", async () => {
    const id = await share(ASHA);
    const see = async (who: string) => [(await posts(who, id)).length, (await photos(who)).length];
    const aim = (people: string[]) => t.as(ASHA, "update posts set people = $2 where workout_id = $1", [id, people]);
    await aim([RAVI]);
    expect([await see(RAVI), await see(ASHA)]).toEqual([[1, 1], [1, 1]]);
    await aim([STRANGER]);
    expect([await see(RAVI), await see(STRANGER), await see(ASHA)]).toEqual([[0, 0], [0, 0], [1, 1]]);
    // Leaving the space ends it, also for someone who was named.
    await aim([RAVI]);
    await t.rpc(RAVI, "leave_space", { p_space: space });
    expect(await see(RAVI)).toEqual([0, 0]);
    await expect(aim([])).rejects.toThrow(/check constraint/);
  });

  it("goes with its workout", async () => {
    const id = await share(ASHA);
    await t.as(ASHA, "delete from workouts where id = $1", [id]);
    expect((await t.db.query("select * from posts")).rows).toEqual([]);
    expect(await photos(RAVI)).toEqual([]);
  });

  it("can't be used to open or change someone else's photo", async () => {
    const id = await share(ASHA);
    const mine = await train(STRANGER);
    await expect(post(STRANGER, mine, [photo(ASHA, id)])).rejects.toThrow(/row-level security/);
    await expect(post(STRANGER, id, [])).rejects.toThrow();
    await expect(upload(STRANGER, photo(ASHA, id))).rejects.toThrow(/row-level security/);
    await t.as(RAVI, "delete from storage.objects");
    await t.as(RAVI, "delete from posts");
    expect(await posts(RAVI, id)).toHaveLength(1);
    expect(await photos(ASHA)).toHaveLength(1);
  });

  it("doesn't let the app ask the inner rule directly, or strangers ask at all", async () => {
    const id = await share(ASHA);
    await expect(t.rpc(RAVI, "post_shared_with_me", { p_workout: id })).rejects.toThrow(/permission denied/);
    await expect(posts(null as never, id)).rejects.toThrow(/permission denied/);
  });
});
