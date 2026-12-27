/**
 * Creating an account, signing in and logging out. Supabase checks passwords and
 * stores them hashed. Our code passes them on, and never saves or logs them.
 */
import { isAuthApiError, isAuthRetryableFetchError, isAuthWeakPasswordError } from "@supabase/supabase-js";
import { replaceAll } from "../db/persist";
import { INITIAL, useStore } from "../store";
import { download, joinData } from "./download";
import { sampleRoutines } from "./sampleRoutines";
import { supabase, temporaryClient } from "./supabase";
import { deleteCloudCopy, flush, uploadAll, withSyncPaused } from "./sync";

/** Matches the shortest password set in Supabase. */
export const MIN_PASSWORD = 8;

export type AccountResult = { ok: true } | { ok: false; message: string };

const failed = (message: string): AccountResult => ({ ok: false, message });
const OFFLINE = "Can't reach Inko's servers. Check your internet and try again.";
const NOT_SET_UP = "Accounts aren't set up in this version of Inko.";

/** Turns Supabase's error into something a person can act on. */
function explain(error: unknown): AccountResult {
  if (isAuthRetryableFetchError(error)) return failed(OFFLINE);
  if (isAuthWeakPasswordError(error)) return failed("That password is too easy to guess. Try a longer one.");
  if (isAuthApiError(error)) {
    switch (error.code) {
      // Doesn't say which one, so nobody can use it to find out who has an account.
      case "invalid_credentials":
        return failed("Email or password is wrong.");
      case "email_exists":
      case "user_already_exists":
        return failed("This email already has an account. Sign in instead.");
      case "email_address_invalid":
      case "validation_failed":
        return failed("That email doesn't look right.");
      case "email_not_confirmed":
        return failed("Open the link in the email we sent you, then sign in.");
      case "over_request_rate_limit":
        return failed("Too many tries. Wait a few minutes and try again.");
      case "signup_disabled":
      case "email_provider_disabled":
        return failed(NOT_SET_UP);
    }
  }
  return failed("Something went wrong. Try again.");
}

/** Checks what can be checked without the internet. Returns a message, or null if it's fine. */
export function checkForm(email: string, password: string, creating: boolean): string | null {
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return "That email doesn't look right.";
  if (!password) return "Enter your password.";
  if (creating && password.length < MIN_PASSWORD) return `Use at least ${MIN_PASSWORD} characters for your password.`;
  return null;
}

/**
 * Creates an account. A guest keeps their user ID and everything they logged,
 * because the email and password are added to the guest itself. Signing up in
 * the normal way would make a second, empty user.
 */
export async function createAccount(email: string, password: string): Promise<AccountResult> {
  const client = supabase;
  if (!client) return failed(NOT_SET_UP);
  email = email.trim();
  return withSyncPaused(async () => {
    try {
      const { data: saved, error: noSession } = await client.auth.getSession();
      if (noSession && isAuthRetryableFetchError(noSession)) return explain(noSession);

      if (saved.session?.user.is_anonymous) {
        const { data, error } = await client.auth.updateUser({ email, password });
        if (error) return explain(error);
        // With "Confirm email" on, Supabase waits for the link before it adds the email.
        if (data.user.email?.toLowerCase() !== email.toLowerCase()) return failed("Open the link in the email we sent you, then sign in.");
      } else {
        const { data, error } = await client.auth.signUp({ email, password });
        if (error) return explain(error);
        if (!data.session) return failed("Open the link in the email we sent you, then sign in.");
      }
      useStore.setState({ accountEmail: email });
      return { ok: true };
    } catch (error) {
      return explain(error);
    }
  });
}

/**
 * Signs in to an account and brings its data to this phone. Nothing on the phone
 * changes until the password is right and everything is downloaded.
 *
 * @param addPhone true to add this phone's workouts to the account, false to drop them
 */
export async function signIn(email: string, password: string, addPhone: boolean): Promise<AccountResult> {
  const client = supabase;
  const temporary = temporaryClient();
  if (!client || !temporary) return failed(NOT_SET_UP);
  email = email.trim();
  return withSyncPaused(async () => {
    try {
      const { data, error } = await temporary.auth.signInWithPassword({ email, password });
      if (error) return explain(error);
      const cloud = await download(temporary).catch(() => null);
      if (!cloud) return failed("Your password is right, but your workouts couldn't be downloaded. Nothing changed. Try again.");

      const before = useStore.getState();
      const { data: old } = await client.auth.getSession();
      const moved = await client.auth.setSession(data.session);
      if (moved.error) return explain(moved.error);
      try {
        await replaceAll(joinData(cloud, before, addPhone, email));
      } catch {
        // The phone kept its old data, so give it back its old login too.
        if (old.session) await client.auth.setSession(old.session);
        else await client.auth.signOut({ scope: "local" });
        return failed("Your workouts couldn't be saved on this phone. Nothing changed.");
      }
      return { ok: true };
    } catch (error) {
      return explain(error);
    }
  });
}

/**
 * For when this phone's own account has to type its password again. The phone
 * already has this person's data, so nothing is downloaded or swapped, and
 * changes that were waiting are sent.
 */
export async function signInAgain(password: string): Promise<AccountResult> {
  const email = useStore.getState().accountEmail;
  if (!supabase || !email) return failed(NOT_SET_UP);
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return explain(error);
    await flush();
    return { ok: true };
  } catch (error) {
    return explain(error);
  }
}

/** Ends the login on this phone only, and leaves the app like a new install. */
async function forgetPerson(): Promise<void> {
  // Clear first. If that fails, the person is still signed in and nothing is lost.
  const routines = sampleRoutines();
  // These belong to the phone, not to the person.
  const { theme, speakReplies, voice, doubleCheck } = useStore.getState();
  await replaceAll({ ...INITIAL, theme, speakReplies, voice, doubleCheck, routines, syncQueue: routines.map((r) => ({ kind: "routine", id: r.id })) });
  // "local" keeps their other phones signed in, and works without internet.
  await supabase?.auth.signOut({ scope: "local" });
}

/**
 * Logs out and clears this phone, so the next person can't see the data.
 *
 * @param evenIfUnsaved true to go ahead although some changes couldn't be uploaded
 * @returns "unsaved" if it stopped because changes would be lost
 */
export async function logOut(evenIfUnsaved = false): Promise<"done" | "unsaved"> {
  if (!(await uploadAll()) && !evenIfUnsaved) return "unsaved";
  return withSyncPaused(async () => {
    // Something may have changed between the upload and now.
    if (useStore.getState().syncQueue.length > 0 && !evenIfUnsaved) return "unsaved";
    await forgetPerson();
    return "done";
  });
}

/**
 * Deletes everything from Supabase and then from this phone. If Supabase can't
 * be reached, nothing is deleted, so nobody thinks their copy is gone when it
 * isn't.
 */
export async function deleteMyData(): Promise<AccountResult> {
  const client = supabase;
  if (!client) {
    useStore.getState().resetAll();
    return { ok: true };
  }
  return withSyncPaused(async () => {
    try {
      const { data, error } = await client.auth.getSession();
      if (error) return isAuthRetryableFetchError(error) ? failed(OFFLINE) : failed("Sign in again first, so your saved copy can be deleted too.");
      if (data.session) await deleteCloudCopy(data.session.user.id);
      else if (useStore.getState().accountEmail) return failed("Sign in again first, so your saved copy can be deleted too.");
    } catch {
      return failed("Your saved copy couldn't be deleted. This phone still has your workouts. Check your internet and try again.");
    }
    try {
      await forgetPerson();
      return { ok: true };
    } catch {
      return failed("Your saved copy was deleted, but this phone couldn't be cleared. Try again.");
    }
  });
}
