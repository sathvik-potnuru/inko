import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import Storage from "expo-sqlite/kv-store";
import { Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
// The publishable (anon) key. It's safe in the app because row-level security
// limits every request to the signed-in person's own rows.
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

/**
 * The Supabase client, or null when no keys are set. Without keys the app runs
 * fully on the phone and nothing is copied.
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          // The guest login is kept in SQLite's key-value store; the web build uses the browser's own storage.
          storage: Platform.OS === "web" ? undefined : Storage,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
        },
      })
    : null;

/** Signs in as a guest the first time, then reuses that guest on every start. */
export async function ensureGuest(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session.user.id;
  const { data: signIn, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return signIn.user?.id ?? null;
}
