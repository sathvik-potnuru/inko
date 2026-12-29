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
import { GUIDE_START, hideTips, useDemo } from "./demoMode";
import { isEmbedded } from "./embed";
import { INKO_LETTERING, parseLettering, type Lettering } from "./lettering";
import { sampleGym } from "./sampleGym";
import { isLang, type Lang } from "./signInText";
import { withSyncPaused } from "./sync";
import { INKO_LOOKS, parseLooks, type Looks } from "./themes";

export const DEMO_PATH = "/demo";
const TAB = "inko-demo-tab";

/** Pages that work on the real account. Opening one in a demo tab ends the demo. */
const REAL_ONLY = ["/welcome", "/account", "/google", "/reset"];

interface Phone {
  theme: ThemeChoice;
  looks: Looks;
  lettering: Lettering;
  language: Lang | null;
}

/** Fills the store with a new sample gym, and starts the guide from its question. */
function fill(phone: Phone): void {
  useDemo.setState({ on: true, ...GUIDE_START });
  useStore.setState({ ...sampleGym(), ...phone });
}

/** What the tab kept, or defaults for someone who came by the link. */
function phoneFromTab(): Phone {
  try {
    const { theme, looks, lettering, language } = JSON.parse(sessionStorage.getItem(TAB) ?? "{}") as Record<string, unknown>;
    return { theme: theme === "light" || theme === "dark" ? theme : "auto", looks: parseLooks(JSON.stringify(looks ?? null)), lettering: parseLettering(JSON.stringify(lettering ?? null)), language: isLang(language) ? language : null };
  } catch {
    return { theme: "auto", looks: INKO_LOOKS, lettering: INKO_LETTERING, language: null };
  }
}

/** Starts the app: the demo in a demo tab or from its link, and otherwise the person's own data. */
export async function start(): Promise<void> {
  if (Platform.OS === "web") {
    // The showcase's phone is always the demo, dark like the page around it. It
    // writes nothing in the tab, which it shares with that page. It opens without
    // tips: the page's Guide switch brings them up.
    if (isEmbedded()) {
      fill({ theme: "dark", looks: INKO_LOOKS, lettering: INKO_LETTERING, language: null });
      return hideTips();
    }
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
  const { theme, looks, lettering, language } = useStore.getState();
  if (Platform.OS === "web") {
    sessionStorage.setItem(TAB, JSON.stringify({ theme, looks, lettering, language }));
    window.location.assign(DEMO_PATH);
    return;
  }
  // An upload that's still going reads the store, so it has to end first.
  await withSyncPaused(async () => fill({ theme, looks, lettering, language }));
}

/** Starts the demo over. */
export function resetDemo(): void {
  const { theme, looks, lettering, language } = useStore.getState();
  fill({ theme, looks, lettering, language });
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
  useDemo.setState({ on: false, ...GUIDE_START, showing: null });
}
