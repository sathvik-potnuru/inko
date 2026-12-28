/**
 * Signing in with Google. The person goes to Google's page and comes back to our
 * /google page with a one-time code, which Supabase swaps for a login.
 *
 * On the website the whole page goes there. A pop-up would be simpler, but it
 * can't talk to our page: the headers that SQLite needs in a browser keep pages
 * from other sites apart. In the app, Google opens in a browser window on top of
 * Inko, because Google doesn't allow signing in inside an app's own page. It
 * comes back with a link that opens Inko, like inko://google.
 *
 * As with a password, nothing on the phone changes until the login works and
 * the account's data is downloaded.
 */
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { createURL } from "expo-linking";
import { router } from "expo-router";
import { openAuthSessionAsync } from "expo-web-browser";
import { Platform } from "react-native";
import { useStore } from "../store";
import { explain, moveIn, problem, type AccountResult } from "./account";
import { download } from "./download";
import { forgetGoogleClient, GOOGLE_STORAGE, googleClient, googleStorage, supabase } from "./supabase";
import { withSyncPaused } from "./sync";

/** The page the person left from. "again" is for this phone's own account. */
export type GoogleMode = "create" | "signin" | "again";

interface Trip {
  mode: GoogleMode;
  /** True when Google is being added to the guest on this phone, who then keeps their user ID. */
  linking: boolean;
  /** When the person left, by this phone's clock. */
  leftAt: number;
}

const TRIP = "inko-google-trip";

/** Where Google's page brings the person back to. It has to be in Supabase's Redirect URLs. */
const comeBackTo = () => (Platform.OS === "web" ? `${location.origin}/google` : createURL("google"));

/** What Google and Supabase added to an address, after the ? and after the #. */
function sentWith(address: string): URLSearchParams {
  const page = new URL(address);
  return new URLSearchParams([...page.searchParams, ...new URLSearchParams(page.hash.slice(1))]);
}

/**
 * Shows Google's page. On the website, that ends this page.
 *
 * @returns in the app, false if the window was closed without an answer
 */
async function show(url: string, back: string): Promise<boolean> {
  if (Platform.OS === "web") {
    location.assign(url);
    return true;
  }
  // In Inko's own task, coming back closes the window. In a task of its own (the default), it stays, and
  // Android shows that old page again the next time instead of the new one.
  const end = await openAuthSessionAsync(url, back, { createTask: false });
  if (end.type !== "success") return false;
  // Android opens our /google page from the link by itself. An iPhone only tells us the link.
  if (Platform.OS === "ios") router.push(`/google?${sentWith(end.url)}`);
  return true;
}

/**
 * Opens Google's page. On the website, nothing after this runs if it works.
 *
 * @param mode where the person tapped the button
 * @returns why it couldn't be opened, or null. In the app, null comes when the window has closed again.
 */
export async function startGoogle(mode: GoogleMode): Promise<AccountResult | null> {
  const left = await leave(mode, mode === "create");
  return typeof left === "boolean" ? null : left;
}

/** @returns true if the person is on the way or back with an answer, false if they closed the window */
async function leave(mode: GoogleMode, mayLink: boolean, chooseAccount = true): Promise<AccountResult | boolean> {
  const google = googleClient();
  if (!supabase || !google) return problem("notSetUp");
  try {
    const { data } = await supabase.auth.getSession();
    const guest = mayLink && data.session?.user.is_anonymous ? data.session : null;
    if (guest) {
      const { error } = await google.auth.setSession(guest);
      if (error) return explain(error);
    }
    const back = comeBackTo();
    const request = {
      provider: "google" as const,
      options: {
        redirectTo: back,
        skipBrowserRedirect: true,
        // Otherwise Google quietly picks the account that was used last.
        queryParams: chooseAccount ? { prompt: "select_account" } : undefined,
      },
    };
    const { data: page, error } = guest ? await google.auth.linkIdentity(request) : await google.auth.signInWithOAuth(request);
    if (error) return explain(error);
    if (!page.url) return problem("googleFailed");
    // Only needed to ask for the page, and a guest who closes the window would leave a copy of their login behind.
    googleStorage.removeItem(GOOGLE_STORAGE);
    // If the window is closed the trip stays, because Android can say "closed" just before it opens our link.
    googleStorage.setItem(TRIP, JSON.stringify({ mode, linking: guest !== null, leftAt: Date.now() } satisfies Trip));
    return await show(page.url, back);
  } catch (error) {
    return explain(error);
  }
}

/** Reads the trip once. Opening the same address again later must not repeat it. */
function takeTrip(): Trip | null {
  const saved = googleStorage.getItem(TRIP);
  googleStorage.removeItem(TRIP);
  return saved ? (JSON.parse(saved) as Trip) : null;
}

export type GoogleReturn =
  /** `joined` means Google was just added to an account that had a password. */
  | { state: "done"; joined: boolean }
  /** The person changed their mind, or opened the address by hand. */
  | { state: "stopped"; mode: GoogleMode | null }
  | { state: "failed"; mode: GoogleMode; result: Extract<AccountResult, { ok: false }> }
  /** On the way to Google once more, so there is nothing to show. */
  | { state: "leaving" };

/**
 * Finishes signing in, after Google sent the person back.
 *
 * @param address the page's full address, with what Google added
 * @param askAddPhone asks whether this phone's workouts should be added to the account. Null stops everything.
 */
export async function finishGoogle(address: string, askAddPhone: (count: number) => Promise<boolean | null>): Promise<GoogleReturn> {
  const trip = takeTrip();
  const google = googleClient();
  const client = supabase;
  if (!trip || !google || !client) return { state: "stopped", mode: null };
  const { mode, linking } = trip;

  const sent = sentWith(address);
  const code = sent.get("code");
  if (!code) {
    if (sent.get("error") === "access_denied") return { state: "stopped", mode };
    // This Google account, or its email, already has an Inko account. A guest
    // can't take it over, so sign in to that one instead.
    const taken = ["identity_already_exists", "email_exists"].includes(sent.get("error_code") ?? "");
    const left = linking && taken ? await leave("signin", false, false) : problem("googleFailed");
    if (left === false) return { state: "stopped", mode };
    return left === true || left.ok ? { state: "leaving" } : { state: "failed", mode, result: left };
  }

  let joined = false;
  const result = await withSyncPaused(async (): Promise<AccountResult | null> => {
    try {
      return await swapCode(client, google, code, trip, askAddPhone, (session) => (joined = joinedOnTrip(session, trip)));
    } catch (error) {
      return explain(error);
    }
  });
  forgetGoogleClient();
  if (result === null) return { state: "stopped", mode };
  return result.ok ? { state: "done", joined } : { state: "failed", mode, result };
}

/**
 * True if Google was added on this trip to an account that was made with a
 * password. Supabase then ends the password and turns sharing off
 * (`..._google_accounts.sql`), so the person has to be told, once.
 *
 * It's this trip if the link to Google is younger than the trip. The link's age
 * is measured with Supabase's clock and the trip with the phone's, so it doesn't
 * matter if they disagree. The link's own `last_sign_in_at` can't be used:
 * Supabase never changes it.
 */
function joinedOnTrip({ user, expires_at, expires_in }: Session, trip: Trip): boolean {
  const google = user.identities?.find((i) => i.provider === "google");
  if (!google?.created_at || !expires_at || !user.identities!.some((i) => i.provider === "email")) return false;
  const signedInAt = (expires_at - expires_in) * 1000;
  return signedInAt - Date.parse(google.created_at) <= Date.now() - trip.leftAt;
}

async function swapCode(
  client: SupabaseClient,
  google: SupabaseClient,
  code: string,
  { mode, linking }: Trip,
  askAddPhone: (count: number) => Promise<boolean | null>,
  onSession: (session: Session) => void,
): Promise<AccountResult | null> {
  const { data, error } = await google.auth.exchangeCodeForSession(code);
  if (error) {
    const known = explain(error);
    return !known.ok && known.problem === "unknown" ? problem("googleFailed") : known;
  }
  const { session, user } = data;
  onSession(session);
  const email = user.email ?? "Google account";
  /** Ends the new login, because it won't be used. */
  const giveUp = () => google.auth.signOut({ scope: "local" });

  if (mode === "again") {
    // The phone has this person's workouts. Anyone else's login would send them to the wrong account.
    if (email.toLowerCase() !== useStore.getState().accountEmail?.toLowerCase()) {
      await giveUp();
      return problem("otherAccount");
    }
    const { error: refused } = await client.auth.setSession(session);
    return refused ? explain(refused) : { ok: true };
  }

  if (linking) {
    // The same user as before, so the phone and Supabase already hold the right data.
    const { data: before } = await client.auth.getSession();
    if (before.session && before.session.user.id !== user.id) {
      await giveUp();
      return problem("googleFailed");
    }
    const { error: refused } = await client.auth.setSession(session);
    if (refused) return explain(refused);
    useStore.setState({ accountEmail: email });
    return { ok: true };
  }

  const cloud = await download(google).catch(() => null);
  if (!cloud) {
    await giveUp();
    return problem("googleFailed");
  }
  // A new account has nothing to mix up, so there is nothing to ask.
  const isNew = !cloud.profile && cloud.workouts.length === 0;
  const count = useStore.getState().workouts.length;
  const addPhone = count === 0 || isNew ? true : await askAddPhone(count);
  if (addPhone === null) {
    await giveUp();
    return null;
  }
  return moveIn(client, google, session, cloud, addPhone, email);
}
