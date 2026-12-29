/**
 * Spaces: close friends or family who see each other's workouts. The rules are
 * in Supabase (`..._spaces.sql`). Nothing about a space is kept on the phone,
 * so it needs the internet and always shows what is shared right now.
 */
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { Platform, Share } from "react-native";
import { create } from "zustand";
import { forgetPhotos, loadPosts, type SharedPost } from "./posts";
import { isDemo } from "./demoMode";
import { ensureLogin, SignedOut, supabase } from "./supabase";
import { flush } from "./sync";

export type SpaceKind = "friends" | "family";
export interface Member {
  id: string;
  name: string;
  me: boolean;
  owner: boolean;
  sharing: boolean;
}
export interface Space {
  id: string;
  kind: SpaceKind;
  name: string;
  invite_code: string;
  /** This person owns it, so they can remove people and change the code. */
  mine: boolean;
  /** Whether this person's own workouts are shown here. */
  sharing: boolean;
  members: Member[];
}
export interface BestSet {
  weight_kg: number | null;
  reps: number | null;
  seconds: number | null;
}
export interface SpaceWorkout {
  workout_id: string;
  space_ids: string[];
  user_id: string;
  person: string;
  me: boolean;
  name: string;
  started_at: string;
  ended_at: string;
  exercises: { exercise_id: string; custom_name: string | null; sets: number; volume_kg: number; best: BestSet }[];
  /** What the person added to it, if anything. */
  post?: SharedPost;
}

/** One person's week in a space. Days, never weights. */
export interface BoardRow {
  id: string;
  place: number;
  name: string;
  me: boolean;
  days: number;
  goal: number;
  /** Weeks in a row that met the goal. */
  streak: number;
}

/** False until Supabase keys are set. Workouts can't reach another phone without it. */
export const spacesAvailable = supabase !== null;

export const KIND: Record<SpaceKind, { label: string; icon: "people" | "home"; hint: string }> = {
  friends: { label: "Close friends", icon: "people", hint: "Train together" },
  family: { label: "Family", icon: "home", hint: "Keep each other going" },
};
export const FEED_PAGE = 30;
export const MAX_SPACE_NAME = 30;

/** Something the person can be told, in plain words. */
export class SpaceProblem extends Error {
  /** @param notSetUp the Supabase project doesn't have this function yet */
  constructor(message: string, readonly notSetUp = false) {
    super(message);
  }
}

const PROBLEMS: Record<string, string> = {
  wrong_code: "That code doesn't match a space. Check it, or ask for a new one.",
  space_full: "This space is full. It can have up to 30 people.",
  too_many_spaces: "You're already in 10 spaces, the most there can be. Leave one first.",
  not_a_member: "You're not in this space any more.",
  not_the_owner: "Only the person who runs this space can do that.",
  wrong_friend_code: "That code doesn't match anyone. Check it with your friend.",
  own_code: "That's your own code. Enter your friend's.",
  too_many_friends: "You have 100 friends and requests, the most there can be. Remove one first.",
  they_are_full: "They can't take more friend requests right now.",
  request_gone: "They took this request back.",
  not_friends: "You're not friends any more, so send them the code instead.",
  invite_gone: "This invite doesn't work any more. Ask for a new one.",
};
const OFFLINE = "Couldn't reach Inko. Check your internet and try again.";

export function explainSpace(error: { message: string; code?: string }): string {
  if (error.code === "PGRST202") return "Spaces aren't set up on this Supabase project yet.";
  return PROBLEMS[error.message] ?? OFFLINE;
}

export async function call<T>(name: string, args: Record<string, unknown> = {}): Promise<T> {
  if (isDemo()) throw new SpaceProblem("Spaces are for real workouts, so they aren't part of the demo.");
  if (!supabase) throw new SpaceProblem("Spaces need Inko's online account, which isn't set up yet.");
  try {
    await ensureLogin();
  } catch (e) {
    throw new SpaceProblem(e instanceof SignedOut ? "Sign in again in Me to see your spaces." : OFFLINE);
  }
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw new SpaceProblem(explainSpace(error), error.code === "PGRST202");
  return data as T;
}

/** The last list that was loaded. Null until the first time. */
export const useSpaces = create<{ list: Space[] | null; problem: string | null }>(() => ({ list: null, problem: null }));

/** Goes up when the person changes, so a slow answer for the last person is dropped. */
let person = 0;

export function forgetSpaces(): void {
  person++;
  forgetPhotos();
  useSpaces.setState({ list: null, problem: null });
}

export async function loadSpaces(): Promise<void> {
  if (!spacesAvailable) return;
  const asked = person;
  try {
    const list = await call<Space[]>("my_spaces");
    if (asked === person) useSpaces.setState({ list, problem: null });
  } catch (e) {
    if (asked === person) useSpaces.setState({ problem: e instanceof SpaceProblem ? e.message : OFFLINE });
  }
}

/** Makes a change, then loads the list again so every page shows it. */
async function change<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const result = await call<T>(name, args);
  await loadSpaces();
  return result;
}

/** @returns the new space's id */
export async function createSpace(kind: SpaceKind, name: string, share: boolean): Promise<string> {
  await flush(); // The others see this person's name, so it has to be there first.
  return change("create_space", { p_kind: kind, p_name: name.trim(), p_share: share });
}

export async function joinSpace(code: string, share: boolean): Promise<string> {
  await flush();
  return change("join_space", { p_code: code, p_share: share });
}

export const setSharing = (space: string, share: boolean) => change<void>("set_sharing", { p_space: space, p_share: share });
export const leaveSpace = (space: string) => change<void>("leave_space", { p_space: space });
export const removeMember = (space: string, user: string) => change<void>("remove_member", { p_space: space, p_user: user });
export const renewInvite = (space: string) => change<void>("renew_invite", { p_space: space });

/** @param space one space, or null for all of them. @param before the last workout's `ended_at`, for older ones */
export async function loadFeed(space: string | null, before: string | null = null): Promise<SpaceWorkout[]> {
  const workouts = await call<SpaceWorkout[]>("spaces_feed", { p_space: space, p_before: before });
  const posts = await loadPosts(supabase!, workouts.map((w) => w.workout_id));
  return workouts.map((w) => ({ ...w, post: posts.get(w.workout_id) }));
}

/** Who kept to their own goal this week, best first. */
export const loadBoard = (space: string) => call<BoardRow[]>("space_board", { p_space: space });

/** Takes a guest out of their spaces after they signed in to an account. If it fails, signing in still worked. */
export async function leaveSpacesAsGuest(client: SupabaseClient, guest: Session): Promise<void> {
  try {
    const { error } = await client.auth.setSession(guest);
    if (error) return;
    await client.rpc("leave_all_spaces");
    await client.rpc("leave_all_friends");
  } catch {
    // The owner can still remove them.
  }
}

/** "A1B2C3D4E5F6" → "A1B2-C3D4-E5F6". */
export const showCode = (code: string) => code.replace(/(.{4})(?=.)/g, "$1-");
export const cleanCode = (typed: string) => typed.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 12);

export type Sent = "sent" | "copied" | "failed";

export const sendInvite = (space: Space): Promise<Sent> =>
  sendMessage(`Join "${space.name}" on Inko so we can see each other's workouts. In Inko, open Community, tap "Join with a code" and enter ${showCode(space.invite_code)}`);

/** Opens the phone's share sheet. On a laptop it copies the message. */
export async function sendMessage(message: string): Promise<Sent> {
  try {
    if (Platform.OS !== "web") {
      await Share.share({ message });
      return "sent";
    }
    await navigator.clipboard.writeText(message);
    return "copied";
  } catch {
    return "failed";
  }
}
