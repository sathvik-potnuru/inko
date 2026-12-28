/** What is left in the database after someone deletes their account. Runs the real migrations on a real Postgres. */
import { beforeEach, expect, it } from "vitest";
import { testDatabase } from "./database";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [ASHA, RAVI] = [uuid(1), uuid(2)] as const;
let t: Awaited<ReturnType<typeof testDatabase>>;

beforeEach(async () => {
  t = await testDatabase();
  for (const [i, [id, name]] of ([[ASHA, "Asha"], [RAVI, "Ravi"]] as const).entries()) {
    const n = 100 * (i + 1);
    await t.addPerson(id, name);
    await t.db.query("insert into auth.identities values ($1, 'google')", [id]);
    await t.db.query("insert into auth.sessions (user_id) values ($1)", [id]);
    const sets = [{ id: uuid(n + 3), type: "normal", weight_kg: 60, reps: 8, seconds: null, done: true }];
    const at = new Date().toISOString();
    await t.rpc(id, "save_workout", {
      p: { id: uuid(n + 1), routine_id: null, name, notes: "", started_at: at, ended_at: at, goal_sets: null, exercises: [{ id: uuid(n + 2), exercise_id: "back_squat", rest_seconds: 60, notes: "", sets }] },
    });
    await t.rpc(id, "save_routine", {
      p: { id: uuid(n + 4), name, notes: "", created_at: at, exercises: [{ id: uuid(n + 5), exercise_id: "back_squat", rest_seconds: 60, notes: "", sets: [] }] },
    });
  }
});

/** Every table that holds something about people, with who it's about. Found by asking Postgres, so a new table can't be forgotten. */
async function rowsAbout(id: string): Promise<string[]> {
  const { rows } = await t.db.query<{ name: string; col: string }>(`
    select c.conrelid::regclass::text as name, a.attname as col from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'auth.users'::regclass`);
  const found = await Promise.all(rows.map(async ({ name, col }) => ((await t.db.query(`select 1 from ${name} where ${col} = $1`, [id])).rows.length ? name : null)));
  const user = await t.db.query("select 1 from auth.users where id = $1", [id]);
  return [...found.filter((name) => name !== null), ...(user.rows.length ? ["auth.users"] : [])].sort();
}

it("deletes the person and everything about them, and nobody else", async () => {
  await t.rpc(ASHA, "create_space", { p_kind: "friends", p_name: "Asha's", p_share: true });
  const others = await rowsAbout(RAVI);
  expect((await rowsAbout(ASHA)).length).toBeGreaterThan(others.length);
  await t.rpc(ASHA, "delete_my_account");
  expect(await rowsAbout(ASHA)).toEqual([]);
  expect(await rowsAbout(RAVI)).toEqual(others);
  // She was alone in her space, so it's gone too.
  expect((await t.db.query("select 1 from spaces")).rows).toEqual([]);
});

it("gives their space to the next member", async () => {
  await t.rpc(ASHA, "create_space", { p_kind: "family", p_name: "Home", p_share: true });
  const [space] = await t.rpc<{ invite_code: string }[]>(ASHA, "my_spaces");
  await t.rpc(RAVI, "join_space", { p_code: space!.invite_code, p_share: true });
  await t.rpc(ASHA, "delete_my_account");
  expect(await t.rpc(RAVI, "my_spaces")).toMatchObject([{ name: "Home", mine: true, members: [{ name: "Ravi", owner: true }] }]);
});

it("does nothing for someone who isn't signed in", async () => {
  await expect(t.rpc(null, "delete_my_account")).rejects.toThrow(/permission denied/);
  expect(await rowsAbout(ASHA)).toContain("auth.users");
});
