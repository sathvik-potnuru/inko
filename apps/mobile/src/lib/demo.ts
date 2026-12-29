/**
 * Entering and leaving the demo.
 *
 * On the website the demo is a fresh start of the app: the page loads again and
 * the real database is never opened, so it can't be changed. The tab remembers
 * that it's in the demo, so a refresh starts the demo again. The installed app
 * can't load itself again, so it swaps the store there and reads the phone's
 * database when the demo ends. Saving and syncing stop either way (demoMode.ts).
 */
import { Platform } from "react-native";
import { boot, reload } from "../db/persist";
import { useStore } from "../store";
import type { ThemeChoice } from "../theme";
import { useDemo } from "./demoMode";
import { isEmbedded } from "./embed";
import { sampleGym } from "./sampleGym";
import { isLang, type Lang } from "./signInText";
import { withSyncPaused } from "./sync";

export const DEMO_PATH = "/demo";
const TAB = "inko-demo-tab";

/** Pages that work on the real account. Opening one in a demo tab ends the demo. */
const REAL_ONLY = ["/welcome", "/account", "/google", "/reset"];

interface Phone {
  theme: ThemeChoice;
  language: Lang | null;
}

/** Fills the store with a new sample gym, and unticks the guide. */
function fill(phone: Phone, guide = true): void {
  useDemo.setState({ on: true, done: [], guide });
  useStore.setState({ ...sampleGym(), ...phone });
}

/** What the tab kept, or defaults for someone who came by the link. */
function phoneFromTab(): Phone {
  try {
    const { theme, language } = JSON.parse(sessionStorage.getItem(TAB) ?? "{}") as Record<string, unknown>;
    return { theme: theme === "light" || theme === "dark" ? theme : "auto", language: isLang(language) ? language : null };
  } catch {
    return { theme: "auto", language: null };
  }
}

/** Starts the app: the demo in a demo tab or from its link, and otherwise the person's own data. */
export async function start(): Promise<void> {
  if (Platform.OS === "web") {
    // The showcase's phone is always the demo, dark like the page around it, with
    // the guide closed. It writes nothing in the tab, which it shares with that page.
    if (isEmbedded()) return fill({ theme: "dark", language: null }, false);
    const path = window.location.pathname.replace(/\/+$/, "");
    if (REAL_ONLY.includes(path)) sessionStorage.removeItem(TAB);
    else if (path === DEMO_PATH || sessionStorage.getItem(TAB) !== null) {
      const phone = phoneFromTab();
      sessionStorage.setItem(TAB, JSON.stringify(phone));
      return fill(phone);
    }
  }
  return boot();
}

/** From the welcome screen, before anyone has signed in. */
export async function enterDemo(): Promise<void> {
  const { theme, language } = useStore.getState();
  if (Platform.OS === "web") {
    sessionStorage.setItem(TAB, JSON.stringify({ theme, language }));
    window.location.assign(DEMO_PATH);
    return;
  }
  // An upload that's still going reads the store, so it has to end first.
  await withSyncPaused(async () => fill({ theme, language }));
}

/** Starts the demo over. The showcase's phone keeps its guide closed. */
export function resetDemo(): void {
  const { theme, language } = useStore.getState();
  fill({ theme, language }, !isEmbedded());
}

/**
 * Ends the demo and forgets everything done in it.
 *
 * @throws if the phone's own data couldn't be read. The demo then goes on.
 */
export async function leaveDemo(): Promise<void> {
  if (Platform.OS === "web") {
    // In the showcase's phone, leaving the demo means starting your own, in the whole tab.
    if (isEmbedded()) {
      window.top?.location.assign("/welcome");
      return;
    }
    sessionStorage.removeItem(TAB);
    window.location.assign("/");
    return;
  }
  await reload();
  useDemo.setState({ on: false, done: [], guide: false });
}
