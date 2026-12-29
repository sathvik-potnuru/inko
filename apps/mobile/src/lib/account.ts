/**
 * Creating an account, signing in and logging out. Supabase checks passwords and
 * stores them hashed. Our code passes them on, and never saves or logs them.
 */
import { isAuthApiError, isAuthRetryableFetchError, isAuthWeakPasswordError, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { replaceAll } from "../db/persist";
import { INITIAL, useStore } from "../store";
import { download, joinData, type CloudData } from "./download";
import { forgetFriends } from "./friends";
import { forgetSpaces, leaveSpacesAsGuest } from "./spaces";
import { sampleRoutines } from "./sampleRoutines";
import { MIN_PASSWORD, SIGN_IN_TEXT, type SignInProblem } from "./signInText";
import { supabase, temporaryClient } from "./supabase";
import { deleteCloudAccount, sync, uploadAll, withSyncPaused } from "./sync";

export type AccountResult = { ok: true } | { ok: false; message: string; /** Set when it can be shown in other languages. */ problem?: SignInProblem };

const failed = (message: string): AccountResult => ({ ok: false, message });
export const problem = (code: SignInProblem): AccountResult => ({ ok: false, message: SIGN_IN_TEXT.en.problems[code], problem: code });

/** Turns Supabase's error into something a person can act on. */
export function explain(error: unknown): AccountResult {
  if (isAuthRetryableFetchError(error)) return problem("offline");
  if (isAuthWeakPasswordError(error)) return problem("tooEasy");
  if (isAuthApiError(error)) {
    switch (error.code) {
      // Doesn't say which one, so nobody can use it to find out who has an account.
      case "invalid_credentials":
        return problem("wrongLogin");
      case "email_exists":
      case "user_already_exists":
        return problem("hasAccount");
      case "email_address_invalid":
      case "validation_failed":
        return problem("badEmail");
      case "email_not_confirmed":
        return problem("confirmEmail");
      case "over_request_rate_limit":
        return problem("tooMany");
      case "signup_disabled":
      case "email_provider_disabled":
        return problem("notSetUp");
    }
  }
  return problem("unknown");
}

/** Checks what can be checked without the internet. Returns the problem, or null if it's fine. */
export function checkForm(email: string, password: string, creating: boolean): SignInProblem | null {
  if (!/^\S+@\S+\.\S+$/.test(email.trim())) return "badEmail";
  if (!password) return "noPassword";
  if (creating && password.length < MIN_PASSWORD) return "tooShort";
  return null;
}

/**
 * Creates an account. A guest keeps their user ID and everything they logged,
 * because the email and password are added to the guest itself. Signing up in
 * the normal way would make a second, empty user.
 */
export async function createAccount(email: string, password: string): Promise<AccountResult> {
  const client = supabase;
  if (!client) return problem("notSetUp");
  email = email.trim();
  return withSyncPaused(async () => {
    try {
      const { data: saved, error: noSession } = await client.auth.getSession();
      if (noSession && isAuthRetryableFetchError(noSession)) return explain(noSession);

      if (saved.session?.user.is_anonymous) {
        const { data, error } = await client.auth.updateUser({ email, password });
        if (error) return explain(error);
        // With "Confirm email" on, Supabase waits for the link before it adds the email.
        if (data.user.email?.toLowerCase() !== email.toLowerCase()) return problem("confirmEmail");
      } else {
        const { data, error } = await client.auth.signUp({ email, password });
        if (error) return explain(error);
        if (!data.session) return problem("confirmEmail");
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
  if (!client || !temporary) return problem("notSetUp");
  email = email.trim();
  return withSyncPaused(async () => {
    try {
      const { data, error } = await temporary.auth.signInWithPassword({ email, password });
      if (error) return explain(error);
      const cloud = await download(temporary).catch(() => null);
      if (!cloud) return problem("notDownloaded");
      return await moveIn(client, temporary, data.session, cloud, addPhone, email);
    } catch (error) {
      return explain(error);
    }
  });
}

/**
 * Gives this phone to an account whose data is already downloaded: first its
 * login, then its data. If the data can't be saved, the old login comes back.
 * Call it with syncing paused.
 *
 * @param temporary the client that signed in to the account
 */
export async function moveIn(
  client: SupabaseClient,
  temporary: SupabaseClient,
  session: Session,
  cloud: CloudData,
  addPhone: boolean,
  email: string,
): Promise<AccountResult> {
  const before = useStore.getState();
  const { data: old } = await client.auth.getSession();
  const moved = await client.auth.setSession(session);
  if (moved.error) return explain(moved.error);
  try {
    await replaceAll(joinData(cloud, before, addPhone, email));
  } catch {
    // The phone kept its old data, so give it back its old login too.
    if (old.session) await client.auth.setSession(old.session);
    else await client.auth.signOut({ scope: "local" });
    return problem("notSaved");
  }
  forgetSpaces();
  forgetFriends();
  // Nobody can get back into the guest, so it shouldn't stay in anyone's space.
  if (old.session?.user.is_anonymous) await leaveSpacesAsGuest(temporary, old.session);
  return { ok: true };
}

/**
 * For when this phone's own account has to type its password again. The phone
 * already has this person's data, so nothing is swapped. Changes that were
 * waiting are sent, and ones from other devices come in.
 */
export async function signInAgain(password: string): Promise<AccountResult> {
  const email = useStore.getState().accountEmail;
  if (!supabase || !email) return problem("notSetUp");
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return explain(error);
    await sync();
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
  const { theme, looks, lettering, language, speakReplies, voice, doubleCheck } = useStore.getState();
  await replaceAll({ ...INITIAL, theme, looks, lettering, language, speakReplies, voice, doubleCheck, routines, syncQueue: routines.map((r) => ({ kind: "routine", id: r.id })) });
  forgetSpaces();
  forgetFriends();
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
 * Deletes the account and everything in it from Supabase, and then from this
 * phone. If Supabase can't be reached, nothing is deleted, so nobody thinks
 * their account is gone when it isn't.
 */
export async function deleteMyAccount(): Promise<AccountResult> {
  const client = supabase;
  if (!client) {
    useStore.getState().resetAll();
    return { ok: true };
  }
  return withSyncPaused(async () => {
    try {
      const { data, error } = await client.auth.getSession();
      if (error) return isAuthRetryableFetchError(error) ? problem("offline") : failed("Sign in again first, so your account can be deleted too.");
      if (data.session) await deleteCloudAccount(data.session.user.id);
      else if (useStore.getState().accountEmail) return failed("Sign in again first, so your account can be deleted too.");
    } catch {
      return failed("Your account couldn't be deleted, and your workouts are still here. Check your internet and try again.");
    }
    try {
      await forgetPerson();
      return { ok: true };
    } catch {
      return failed("Your account was deleted, but this phone couldn't be cleared. Try again.");
    }
  });
}
