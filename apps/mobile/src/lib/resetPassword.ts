/**
 * "Forgot password": sends a link, and sets the new password when it's opened.
 *
 * The link opens the website, also for someone using the installed app, who then
 * signs in there with the new password. What proves who they are is in the part
 * of the address after "#", which browsers never send to a server.
 */
import { isAuthApiError, isAuthRetryableFetchError, isAuthWeakPasswordError, type AuthError } from "@supabase/supabase-js";
import { Platform } from "react-native";
import { INKO_LINK } from "./shareWorkout";
import type { SignInProblem } from "./signInText";
import { temporaryClient } from "./supabase";

/** Only once an email service is connected (LAUNCH.md). Before that, nobody outside the team would get the email. */
export const canResetPassword = process.env.EXPO_PUBLIC_EMAIL_READY === "1";

export interface ResetLink {
  access_token: string;
  refresh_token: string;
}

/** Reads the address an email link opened. "expired" also covers a link that was used before. */
export function readResetLink(hash: string): ResetLink | "expired" | null {
  const part = new URLSearchParams(hash.replace(/^#/, ""));
  if (part.has("error") || part.has("error_code")) return "expired";
  const [access_token, refresh_token] = [part.get("access_token"), part.get("refresh_token")];
  return part.get("type") === "recovery" && access_token && refresh_token ? { access_token, refresh_token } : null;
}

/**
 * Asks for the email. The answer is the same whether or not the address has an
 * account, so nobody can use this to find out who does.
 *
 * @returns the problem, or null when the person should look at their email
 */
export async function sendResetLink(email: string): Promise<SignInProblem | null> {
  const client = temporaryClient();
  if (!client) return "notSetUp";
  const site = Platform.OS === "web" ? window.location.origin : INKO_LINK;
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${site}/reset` }).catch((e: AuthError) => ({ error: e }));
  if (!error) return null;
  if (isAuthRetryableFetchError(error)) return "offline";
  if (isAuthApiError(error) && error.code === "over_request_rate_limit") return "tooMany";
  if (isAuthApiError(error) && (error.code === "validation_failed" || error.code === "email_address_invalid")) return "badEmail";
  // "Too many emails" happens only for an address that has an account, so it isn't told.
  return isAuthApiError(error) ? null : "unknown";
}

/** @returns the problem, or null once the new password works. Every phone then has to sign in with it. */
export async function setNewPassword(link: ResetLink, password: string): Promise<SignInProblem | "linkExpired" | null> {
  const client = temporaryClient();
  if (!client) return "notSetUp";
  const explain = (error: unknown) =>
    isAuthRetryableFetchError(error) ? "offline" : isAuthWeakPasswordError(error) ? "tooEasy" : isAuthApiError(error) && error.code === "over_request_rate_limit" ? "tooMany" : null;
  try {
    const opened = await client.auth.setSession(link);
    if (opened.error) return explain(opened.error) ?? "linkExpired";
    const { error } = await client.auth.updateUser({ password });
    // Typing the old password again is fine: they know it now.
    if (error && !(isAuthApiError(error) && error.code === "same_password")) return explain(error) ?? "unknown";
    // Someone else may know the old password. If this fails, the new one still works.
    await client.auth.signOut({ scope: "global" }).catch(() => {});
    return null;
  } catch (error) {
    return explain(error) ?? "unknown";
  }
}
