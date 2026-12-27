/**
 * Signing in with Google, on the website. The whole page goes to Google and
 * comes back to /google with a one-time code, which Supabase swaps for a login.
 *
 * A pop-up would be simpler, but it can't talk to our page: the headers that
 * SQLite needs in a browser keep pages from other sites apart.
 *
 * As with a password, nothing on the phone changes until the login works and
 * the account's data is downloaded.
 */
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { useStore } from "../store";
import { explain, moveIn, problem, type AccountResult } from "./account";
import { download } from "./download";
import { forgetGoogleClient, googleClient, supabase } from "./supabase";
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

/**
 * Opens Google's page. If it works, this page is gone and nothing is returned.
 *
 * @param mode where the person tapped the button
 * @returns why it couldn't be opened
 */
export function startGoogle(mode: GoogleMode): Promise<AccountResult | null> {
  return leave(mode, mode === "create");
}

async function leave(mode: GoogleMode, mayLink: boolean, chooseAccount = true): Promise<AccountResult | null> {
  const google = googleClient();
  if (!supabase || !google) return problem("notSetUp");
  try {
    const { data } = await supabase.auth.getSession();
    const guest = mayLink && data.session?.user.is_anonymous ? data.session : null;
    if (guest) {
      const { error } = await google.auth.setSession(guest);
      if (error) return explain(error);
    }
    const request = {
      provider: "google" as const,
      options: {
        redirectTo: `${location.origin}/google`,
        skipBrowserRedirect: true,
        // Otherwise Google quietly picks the account that was used last.
        queryParams: chooseAccount ? { prompt: "select_account" } : undefined,
      },
    };
    const { data: page, error } = guest ? await google.auth.linkIdentity(request) : await google.auth.signInWithOAuth(request);
    if (error) return explain(error);
    if (!page.url) return problem("googleFailed");
    sessionStorage.setItem(TRIP, JSON.stringify({ mode, linking: guest !== null, leftAt: Date.now() } satisfies Trip));
    location.assign(page.url);
    return null;
  } catch (error) {
    return explain(error);
  }
}

/** Reads the trip once. Opening the same address again later must not repeat it. */
function takeTrip(): Trip | null {
  const saved = sessionStorage.getItem(TRIP);
  sessionStorage.removeItem(TRIP);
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

  const page = new URL(address);
  const sent = new URLSearchParams([...page.searchParams, ...new URLSearchParams(page.hash.slice(1))]);
  const code = sent.get("code");
  if (!code) {
    if (sent.get("error") === "access_denied") return { state: "stopped", mode };
    // This Google account, or its email, already has an Inko account. A guest
    // can't take it over, so sign in to that one instead.
    const taken = ["identity_already_exists", "email_exists"].includes(sent.get("error_code") ?? "");
    const left = linking && taken ? await leave("signin", false, false) : problem("googleFailed");
    return left && !left.ok ? { state: "failed", mode, result: left } : { state: "leaving" };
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
