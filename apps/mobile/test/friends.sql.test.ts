/** Friend requests and invites to spaces. Runs the real migrations on a real Postgres. */
import { beforeEach, expect, it } from "vitest";
import { testDatabase } from "./database";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [ASHA, RAVI, MEERA] = [uuid(1), uuid(2), uuid(3)] as const;
let t: Awaited<ReturnType<typeof testDatabase>>;

const mine = (who: string) => t.rpc<any>(who, "my_friends");
const ask = async (who: string, other: string) => t.rpc<string>(who, "ask_friend", { p_code: (await mine(other)).code });
const befriend = async (a: string, b: string) => {
  await ask(a, b);
  await t.rpc(b, "answer_friend", { p_user: a, p_accept: true });
};
const create = (who: string) => t.rpc<string>(who, "create_space", { p_kind: "friends", p_name: "Gym gang", p_share: true });
const members = async (who: string) => (await t.rpc<any[]>(who, "my_spaces"))[0]?.members.map((m: any) => m.name) ?? [];

beforeEach(async () => {
  t = await testDatabase();
  await t.addPerson(ASHA, "Asha");
  await t.addPerson(RAVI, "Ravi");
  await t.addPerson(MEERA, "Meera");
});

it("makes friends only after a yes", async () => {
  expect(await ask(ASHA, RAVI)).toBe("asked");
  expect((await mine(ASHA)).outgoing).toEqual([{ id: RAVI, name: "Ravi" }]);
  expect(await mine(RAVI)).toMatchObject({ incoming: [{ id: ASHA, name: "Asha" }], friends: [] });
  await t.rpc(RAVI, "answer_friend", { p_user: ASHA, p_accept: true });
  expect((await mine(ASHA)).friends).toMatchObject([{ name: "Ravi" }]);
  expect((await mine(RAVI)).friends).toMatchObject([{ name: "Asha" }]);
  expect(await mine(MEERA)).toMatchObject({ friends: [], incoming: [], outgoing: [] });
});

it("can't accept its own request, and a no leaves nothing", async () => {
  await ask(ASHA, RAVI);
  await expect(t.rpc(ASHA, "answer_friend", { p_user: RAVI, p_accept: true })).rejects.toThrow("request_gone");
  await t.rpc(RAVI, "answer_friend", { p_user: ASHA, p_accept: false });
  expect((await mine(ASHA)).outgoing).toEqual([]);
});

it("makes friends at once when both asked, and refuses wrong codes", async () => {
  await ask(ASHA, RAVI);
  expect(await ask(ASHA, RAVI)).toBe("asked");
  expect(await ask(RAVI, ASHA)).toBe("friends");
  await expect(ask(ASHA, ASHA)).rejects.toThrow("own_code");
  await expect(t.rpc(ASHA, "ask_friend", { p_code: "000000000000" })).rejects.toThrow("wrong_friend_code");
});

it("puts a friend in a space only after they say yes", async () => {
  await befriend(ASHA, RAVI);
  const id = await create(ASHA);
  await t.rpc(ASHA, "invite_friend", { p_space: id, p_user: RAVI });
  expect(await members(ASHA)).toEqual(["Asha"]);
  expect((await mine(ASHA)).friends[0].invited).toEqual([id]);
  expect((await mine(RAVI)).invites).toEqual([{ space_id: id, space: "Gym gang", kind: "friends", from: "Asha" }]);
  await t.rpc(RAVI, "answer_space_invite", { p_space: id, p_accept: true, p_share: false });
  expect(await members(RAVI)).toEqual(["Asha", "Ravi"]);
  expect((await mine(RAVI)).invites).toEqual([]);
});

it("invites only friends, only from inside, and nobody joins without an invite", async () => {
  await befriend(ASHA, RAVI);
  const id = await create(ASHA);
  await expect(t.rpc(ASHA, "invite_friend", { p_space: id, p_user: MEERA })).rejects.toThrow("not_friends");
  await expect(t.rpc(RAVI, "invite_friend", { p_space: id, p_user: ASHA })).rejects.toThrow("not_a_member");
  await expect(t.rpc(MEERA, "answer_space_invite", { p_space: id, p_accept: true, p_share: true })).rejects.toThrow("invite_gone");
});

it("doesn't let someone who was removed come back, or their invites work", async () => {
  await befriend(ASHA, RAVI);
  await befriend(RAVI, MEERA);
  const id = await create(ASHA);
  await t.rpc(ASHA, "invite_friend", { p_space: id, p_user: RAVI });
  await t.rpc(RAVI, "answer_space_invite", { p_space: id, p_accept: true, p_share: true });
  await t.rpc(RAVI, "invite_friend", { p_space: id, p_user: MEERA });
  await t.rpc(ASHA, "remove_member", { p_space: id, p_user: RAVI });
  await expect(t.rpc(RAVI, "answer_space_invite", { p_space: id, p_accept: true, p_share: true })).rejects.toThrow("invite_gone");
  await expect(t.rpc(MEERA, "answer_space_invite", { p_space: id, p_accept: true, p_share: true })).rejects.toThrow("invite_gone");
});

it("ends invites with the friendship, and leaves nothing of a guest or a deleted account", async () => {
  await befriend(ASHA, RAVI);
  const id = await create(ASHA);
  await t.rpc(ASHA, "invite_friend", { p_space: id, p_user: RAVI });
  await t.rpc(RAVI, "remove_friend", { p_user: ASHA });
  expect(await mine(RAVI)).toMatchObject({ friends: [], invites: [] });
  await befriend(ASHA, RAVI);
  await t.rpc(RAVI, "leave_all_friends");
  expect((await mine(ASHA)).friends).toEqual([]);
  await befriend(ASHA, MEERA);
  await t.rpc(MEERA, "delete_my_account");
  expect((await mine(ASHA)).friends).toEqual([]);
});

it("keeps the tables and helpers away from the app", async () => {
  await ask(ASHA, RAVI);
  for (const table of ["friend_codes", "friendships", "space_invites"]) expect(await t.as(RAVI, `select * from ${table}`)).toEqual([]);
  await expect(t.as(RAVI, "insert into friendships values ($1, $2, now(), now())", [ASHA, RAVI])).rejects.toThrow("row-level security");
  await expect(t.rpc(RAVI, "are_friends", { p_one: ASHA, p_two: RAVI })).rejects.toThrow("permission denied");
  await expect(t.rpc(null, "my_friends")).rejects.toThrow("permission denied");
});
