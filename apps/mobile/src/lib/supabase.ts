import { createClient, isAuthRetryableFetchError, type SupabaseClient, type SupabaseClientOptions } from "@supabase/supabase-js";
import Storage from "expo-sqlite/kv-store";
import { Platform } from "react-native";
import { useStore } from "../store";
import { isDemo } from "./demoMode";
import { addCrypto } from "./phoneCrypto";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
// The publishable (anon) key. It's safe in the app because row-level security
// limits every request to the signed-in person's own rows.
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

const connect = (auth: SupabaseClientOptions<"public">["auth"]) => (url && key ? createClient(url, key, { auth }) : null);

/**
 * The Supabase client, or null when no keys are set. Without keys the app runs
 * fully on the phone and nothing is copied.
 */
export const supabase: SupabaseClient | null = connect({
  // The login is kept in SQLite's key-value store; the web build uses the browser's own storage.
  storage: Platform.OS === "web" ? undefined : Storage,
  persistSession: true,
  autoRefreshToken: true,
  detectSessionInUrl: false,
});

/**
 * A second client that forgets its login. Signing in to an account uses it to
 * check the password and download everything first. If that fails halfway, the
 * phone still has its old login and data.
 */
export function temporaryClient(): SupabaseClient | null {
  return connect({ persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "inko-signing-in" });
}

let demo: SupabaseClient | null = null;

/**
 * The demo's own guest login, which voice needs. It has its own place in storage,
 * so the demo can't replace or end the login of someone who uses Inko for real on
 * this device. It's kept, so trying the demo twice doesn't make two guests.
 */
function demoClient(): SupabaseClient | null {
  demo ??= connect({
    storage: Platform.OS === "web" ? undefined : Storage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    storageKey: "inko-demo",
  });
  return demo;
}

/** The client whose login voice uses. */
const loginClient = () => (isDemo() ? demoClient() : supabase);

/**
 * The client for signing in with Google. The person leaves for
 * Google's page and comes back, so it has to remember its half of the exchange
 * until then. This tab's own storage does that, and is empty once the tab closes.
 * Like the one above, it leaves this phone's login alone.
 */
export function googleClient(): SupabaseClient | null {
  if (Platform.OS !== "web") addCrypto();
  return connect({ storage: googleStorage, persistSession: true, autoRefreshToken: false, detectSessionInUrl: false, flowType: "pkce", storageKey: GOOGLE_STORAGE });
}

/** Where that client keeps its login. What else it keeps starts with the same name. */
export const GOOGLE_STORAGE = "inko-google";

/** What the trip to Google has to remember: in a browser's tab, or on a phone's disk, because the phone may close Inko meanwhile. */
export const googleStorage = {
  getItem: (name: string): string | null => (Platform.OS === "web" ? sessionStorage.getItem(name) : Storage.getItemSync(name)),
  setItem: (name: string, value: string): void => (Platform.OS === "web" ? sessionStorage.setItem(name, value) : Storage.setItemSync(name, value)),
  removeItem: (name: string): void => void (Platform.OS === "web" ? sessionStorage.removeItem(name) : Storage.removeItemSync(name)),
};

/** Forgets what the Google client kept. The login itself has been moved by then, so it must not be ended. */
export function forgetGoogleClient(): void {
  const names = Platform.OS === "web" ? Object.keys(sessionStorage) : Storage.getAllKeysSync();
  for (const name of names) if (name.startsWith(GOOGLE_STORAGE)) googleStorage.removeItem(name);
}

let googleOn: Promise<boolean> | null = null;

/** Whether this Supabase project has Google turned on. If we can't find out, the button isn't shown. */
export function googleAvailable(): Promise<boolean> {
  if (!url || !key) return Promise.resolve(false);
  googleOn ??= fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
    .then(async (response) => response.ok && (await response.json())?.external?.google === true)
    .catch(() => {
      googleOn = null; // Offline now, so ask again next time.
      return false;
    });
  return googleOn;
}

/** This phone's account needs its password again, for example after its login was ended on the server. */
export class SignedOut extends Error {
  constructor() {
    super("Sign in again");
    this.name = "SignedOut";
  }
}

export interface Login {
  userId: string;
  /** Proves who the person is to the voice server. Lasts about an hour. */
  token: string;
}

/** One sign-in at a time for each client. */
const signingIn = new Map<SupabaseClient, Promise<Login>>();

/**
 * Finds this phone's login, or signs in as a guest if there has never been one.
 *
 * Syncing and voice can both ask at the same moment on a new phone. They share
 * one sign-in, or each would make its own guest.
 *
 * @returns null when no Supabase keys are set
 * @throws {SignedOut} if this phone's account has to sign in again
 * @throws if Supabase can't be reached
 */
export async function ensureLogin(): Promise<Login | null> {
  const client = loginClient();
  if (!client) return null;
  const going = signingIn.get(client) ?? findOrMakeLogin(client).finally(() => signingIn.delete(client));
  signingIn.set(client, going);
  return going;
}

async function findOrMakeLogin(client: SupabaseClient): Promise<Login> {
  const { data, error } = await client.auth.getSession();
  if (data.session) return { userId: data.session.user.id, token: data.session.access_token };
  // No internet is not the same as no login. A new guest here would cut the person off from their data.
  if (error && isAuthRetryableFetchError(error)) throw error;
  if (useStore.getState().accountEmail) throw new SignedOut();
  if (error) throw error;
  const guest = await client.auth.signInAnonymously();
  if (guest.error) throw guest.error;
  if (!guest.data.session) throw new Error("Couldn't sign in as a guest");
  return { userId: guest.data.session.user.id, token: guest.data.session.access_token };
}

/**
 * Gets a new token after the voice server refused the old one.
 *
 * @returns null if there is nothing to renew
 */
export async function renewToken(): Promise<string | null> {
  const client = loginClient();
  if (!client) return null;
  const { data, error } = await client.auth.refreshSession();
  if (error && isAuthRetryableFetchError(error)) throw error;
  return data.session?.access_token ?? null;
}
