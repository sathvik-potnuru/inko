/**
 * Friends: people who both said yes, so they can be added to a space with one tap.
 * It shares only names. The rules are in Supabase (`..._friends.sql`).
 */
import { create } from "zustand";
import { isDemo } from "./demoMode";
import { call, loadSpaces, sendMessage, showCode, SpaceProblem, spacesAvailable, type Sent, type SpaceKind } from "./spaces";
import { flush } from "./sync";

export interface Friend {
  id: string;
  name: string;
}
export interface Friends {
  code: string;
  /** `invited` holds the spaces they were already asked to join. */
  friends: (Friend & { invited: string[] })[];
  incoming: Friend[];
  outgoing: Friend[];
  invites: { space_id: string; space: string; kind: SpaceKind; from: string }[];
}

/** `missing` means Supabase doesn't have the friends file yet, so the app hides friends. */
export const useFriends = create<{ data: Friends | null; problem: string | null; missing: boolean }>(() => ({ data: null, problem: null, missing: false }));

/** Goes up when the person changes, so a slow answer for the last person is dropped. */
let person = 0;

export function forgetFriends(): void {
  person++;
  useFriends.setState({ data: null, problem: null, missing: false });
}

export async function loadFriends(): Promise<void> {
  if (!spacesAvailable || isDemo()) return;
  const asked = person;
  try {
    const data = await call<Friends>("my_friends");
    if (asked === person) useFriends.setState({ data, problem: null, missing: false });
  } catch (e) {
    if (asked !== person) return;
    if (e instanceof SpaceProblem && e.notSetUp) useFriends.setState({ data: null, problem: null, missing: true });
    else useFriends.setState({ problem: e instanceof SpaceProblem ? e.message : "Couldn't load your friends. Try again." });
  }
}

async function change<T>(name: string, args: Record<string, unknown>): Promise<T> {
  try {
    return await call<T>(name, args);
  } finally {
    await loadFriends(); // Also after a problem, because the list was probably old.
  }
}

/** @returns "friends" when the other person had already asked */
export async function askFriend(code: string): Promise<"asked" | "friends"> {
  await flush(); // They see this person's name, so it has to be there first.
  return change("ask_friend", { p_code: code });
}

export async function answerFriend(user: string, accept: boolean): Promise<void> {
  if (accept) await flush();
  await change<void>("answer_friend", { p_user: user, p_accept: accept });
}

export const removeFriend = (user: string) => change<void>("remove_friend", { p_user: user });
export const inviteFriend = (space: string, user: string) => change<void>("invite_friend", { p_space: space, p_user: user });

export async function answerInvite(space: string, accept: boolean, share: boolean): Promise<void> {
  if (accept) await flush();
  await change<void>("answer_space_invite", { p_space: space, p_accept: accept, p_share: share });
  if (accept) await loadSpaces();
}

export const sendCode = (code: string): Promise<Sent> =>
  sendMessage(`Add me as a friend on Inko. Open Community, tap "Friends" and enter ${showCode(code)}`);
