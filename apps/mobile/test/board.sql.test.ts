/** Who leads the week in a space, and what is kept private. Runs the real migrations on a real Postgres. */
import { beforeEach, describe, expect, it } from "vitest";
import { testDatabase } from "./database";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [ASHA, RAVI, MEENA, STRANGER] = [uuid(1), uuid(2), uuid(3), uuid(4)] as const;
let t: Awaited<ReturnType<typeof testDatabase>>;
let space: string;
let n = 100;

/** The start of this training week in India, in ms. */
let monday: number;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** @param day days after Monday at 10 AM in India, which may be before it or still to come */
async function train(who: string, day: number, hour = 10) {
  const at = new Date(monday + day * DAY + hour * HOUR).toISOString();
  await t.rpc(who, "save_workout", { p: {
    id: uuid(++n), routine_id: null, name: "Legs", notes: "secret", started_at: at, ended_at: at, goal_sets: null,
    exercises: [{ id: uuid(++n), exercise_id: "back_squat", rest_seconds: 60, notes: "secret", sets: [{ id: uuid(++n), type: "normal", weight_kg: 100, reps: 5, seconds: null, done: true }] }],
  } });
}
const goal = (who: string, days: number) => t.as(who, "update profiles set weekly_goal = $1", [days]);
const board = (who: string) => t.rpc<any[]>(who, "space_board", { p_space: space });
const short = async (who = ASHA) => (await board(who)).map((r) => [r.place, r.name, r.days, r.goal, r.streak]);

beforeEach(async () => {
  t = await testDatabase();
  const { rows } = await t.db.query<{ m: Date }>("select (date_trunc('week', (now() at time zone 'Asia/Kolkata') - interval '4 hours') at time zone 'Asia/Kolkata') as m");
  monday = rows[0]!.m.getTime();
  for (const [id, name] of [[ASHA, "Asha"], [RAVI, "Ravi"], [MEENA, "Meena"], [STRANGER, "Stranger"]] as const) await t.addPerson(id, name);
  space = await t.rpc<string>(ASHA, "create_space", { p_kind: "friends", p_name: "Gym", p_share: true });
  const [mine] = await t.rpc<any[]>(ASHA, "my_spaces");
  for (const who of [RAVI, MEENA]) await t.rpc(who, "join_space", { p_code: mine.invite_code, p_share: true });
  // Everyone has shared for a long time, so past weeks count.
  await t.db.query("update space_members set shared_from = now() - interval '1 year'");
});

describe("the week in a space", () => {
  it("ranks by the person's own goal, and more days wins a tie", async () => {
    await goal(ASHA, 4);
    await goal(RAVI, 1);
    await goal(MEENA, 5);
    for (const d of [0, 1, 2, 3]) await train(ASHA, d);
    await train(RAVI, 0);
    for (const d of [0, 1, 2]) await train(MEENA, d);
    // 4 of 4 beats 1 of 1, so a tiny goal doesn't help.
    expect(await short()).toEqual([[1, "Asha", 4, 4, 1], [2, "Ravi", 1, 1, 1], [3, "Meena", 3, 5, 0]]);
  });

  it("then the longer streak wins, and equal people share a place", async () => {
    for (const who of [ASHA, RAVI, MEENA]) { await goal(who, 1); await train(who, 0); }
    await train(RAVI, -7);
    await train(RAVI, -14);
    // A gap before this one, so it isn't part of the streak.
    await train(RAVI, -28);
    expect(await short()).toEqual([[1, "Ravi", 1, 1, 3], [2, "Asha", 1, 1, 1], [2, "Meena", 1, 1, 1]]);
  });

  it("keeps last week's streak while this week isn't finished", async () => {
    await goal(ASHA, 1);
    await train(ASHA, -7);
    await train(ASHA, -14);
    expect((await short())[0]).toEqual([1, "Asha", 0, 1, 2]);
  });

  it("lists someone with no workouts, and someone without a profile", async () => {
    await t.db.query("delete from profiles where id = $1", [MEENA]);
    expect(await short()).toEqual([[1, "Asha", 0, 4, 0], [1, "Ravi", 0, 4, 0], [1, "", 0, 4, 0]]);
  });

  it("ends a day at 4 AM in India, and counts two workouts in a day once", async () => {
    await train(ASHA, 0, 10);
    await train(ASHA, 1, 3); // 3 AM on Tuesday is still Monday.
    await train(RAVI, 0, 3); // 3 AM on Monday is still last week.
    expect((await short()).map((r) => [r[1], r[2]])).toEqual([["Asha", 1], ["Ravi", 0], ["Meena", 0]]);
  });

  it("leaves out people who don't share, and workouts from before they did", async () => {
    await train(RAVI, 0);
    await t.rpc(MEENA, "set_sharing", { p_space: space, p_share: false });
    await t.db.query("update space_members set shared_from = now() + interval '1 day' where user_id = $1", [RAVI]);
    expect((await short(MEENA)).map((r) => [r[1], r[2]])).toEqual([["Asha", 0], ["Ravi", 0]]);
  });

  it("gives an outsider nothing, and never a weight or a note", async () => {
    await train(ASHA, 0);
    await expect(board(STRANGER)).rejects.toThrow("not_a_member");
    await expect(t.rpc(null, "space_board", { p_space: space })).rejects.toThrow(/permission denied/);
    const [first] = await board(RAVI);
    expect(Object.keys(first).sort()).toEqual(["days", "goal", "id", "me", "name", "place", "streak"]);
  });
});

describe("body and food", () => {
  it("can be reached only by the person, and goes with the account", async () => {
    await t.as(ASHA, "insert into day_logs (day, weight_kg, protein_g) values ('2026-12-28', 64.5, 90)");
    expect(await t.as(ASHA, "select weight_kg::float from day_logs")).toEqual([{ weight_kg: 64.5 }]);
    expect(await t.as(RAVI, "select * from day_logs")).toEqual([]);
    await expect(t.as(RAVI, "insert into day_logs (user_id, day) values ($1, '2026-12-27')", [ASHA])).rejects.toThrow();
    await t.rpc(ASHA, "delete_my_account");
    expect((await t.db.query("select * from day_logs")).rows).toEqual([]);
  });
});
