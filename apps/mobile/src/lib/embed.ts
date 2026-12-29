/**
 * Whether Inko runs inside the phone on the showcase page (`/about`). That phone
 * is always the demo, in the app's layout, and keeps nothing in the tab, so the
 * page around it opens normally after a refresh.
 */
import { Platform } from "react-native";

/** The website's showcase page, for visitors who haven't started yet. */
export const SHOWCASE_PATH = "/about";

/** True in the showcase's phone, or in any other page's frame. */
export function isEmbedded(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true; // A page from another website put us in a frame.
  }
}
