/** Two-way sync finds changes by `updated_at`, so saving something again must move it. Runs on a real Postgres. */
import { beforeAll, expect, it } from "vitest";
import { testDatabase } from "./database";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

let t: Awaited<ReturnType<typeof testDatabase>>;
beforeAll(async () => {
  t = await testDatabase();
  await t.addPerson(uuid(1), "Asha");
});

it.each([
  ["workouts", "save_workout", { started_at: "2026-12-28T08:00:00Z", ended_at: "2026-12-28T09:00:00Z" }],
  ["routines", "save_routine", { created_at: "2026-12-28T08:00:00Z" }],
])("gives %s a new time on every save", async (table, save, times) => {
  const p = { id: uuid(9), name: "Push", notes: "", exercises: [], ...times };
  const time = async () => JSON.stringify(await t.as(uuid(1), `select updated_at::text from ${table}`));
  await t.rpc(uuid(1), save, { p });
  const first = await time();
  await t.rpc(uuid(1), save, { p: { ...p, name: "Push 2" } });
  expect(await time()).not.toBe(first);
});
