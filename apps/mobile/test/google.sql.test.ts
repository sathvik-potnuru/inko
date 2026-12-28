/** What happens in the database when Google is added to an account. Runs the real migrations on a real Postgres. */
import { beforeEach, expect, it } from "vitest";
import { testDatabase } from "./database";

const [OWNER, OTHER] = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"] as const;
let t: Awaited<ReturnType<typeof testDatabase>>;

beforeEach(async () => {
  t = await testDatabase();
  for (const [id, name] of [[OWNER, "Asha"], [OTHER, "Ravi"]] as const) {
    await t.addPerson(id, name);
    await t.db.query("insert into auth.sessions (user_id) values ($1)", [id]);
    await t.rpc(id, "create_space", { p_kind: "friends", p_name: name, p_share: true });
  }
});

/** Makes the account the way signing up with a password does. */
const withPassword = (id: string) => t.db.query("update auth.users set email = id || '@example.com', encrypted_password = 'hash' where id = $1", [id]);
/** Adds a way to sign in, as the role Supabase Auth uses. */
const add = (id: string, provider: string) =>
  t.db.transaction(async (tx) => {
    await tx.exec("set local role supabase_auth_admin");
    await tx.query("insert into auth.identities (user_id, provider) values ($1, $2)", [id, provider]);
  });
async function account(id: string) {
  const { rows } = await t.db.query<{ password: string | null; logins: number }>(
    "select encrypted_password as password, (select count(*)::int from auth.sessions where user_id = u.id) as logins from auth.users u where id = $1",
    [id],
  );
  const [space] = await t.rpc<{ sharing: boolean }[]>(id, "my_spaces");
  return { ...rows[0]!, sharing: space!.sharing };
}
const UNTOUCHED = { password: "hash", logins: 1, sharing: true };

it("locks out whoever made the account with a password", async () => {
  await withPassword(OWNER);
  await withPassword(OTHER);
  await add(OWNER, "google");
  expect(await account(OWNER)).toEqual({ password: null, logins: 0, sharing: false });
  expect(await account(OTHER)).toEqual(UNTOUCHED);
});

it("lets the owner share in their spaces again", async () => {
  await withPassword(OWNER);
  await add(OWNER, "google");
  const [space] = await t.rpc<{ id: string }[]>(OWNER, "my_spaces");
  await t.rpc(OWNER, "set_sharing", { p_space: space!.id, p_share: true });
  expect((await account(OWNER)).sharing).toBe(true);
});

it("changes nothing for a guest, who has no email yet", async () => {
  await add(OWNER, "google");
  expect(await account(OWNER)).toEqual({ ...UNTOUCHED, password: null });
});

it("changes nothing when the account is made with a password", async () => {
  await withPassword(OWNER);
  await add(OWNER, "email");
  expect(await account(OWNER)).toEqual(UNTOUCHED);
});

it("can't be called from the app", async () => {
  await expect(t.as(OTHER, "select protect_joined_account()")).rejects.toThrow(/permission denied|only be called as/);
});
