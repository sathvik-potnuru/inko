/** Which arrangement a page uses. The rules are in .claude/skills/inko-layouts/SKILL.md. */
import { Platform, useWindowDimensions } from "react-native";
import { create } from "zustand";

/** "app" is the installed app. The others are the website, by the width of the window. */
/** The bar at the top of the website. */
export const TOP_BAR = 64;

export type Layout = "app" | "narrow" | "medium" | "wide";

/** Shows the phone app's layout in a browser, to try it without a phone. */
const SHOW_APP = process.env.EXPO_PUBLIC_LAYOUT === "app";

const VIEW = "inko-view";

/** `?view=mobile` or `?view=web` in the address wins, so either can be sent as a link. Then what was chosen in this browser. */
export function firstView(search: string, saved: string | null): boolean {
  const asked = new URLSearchParams(search).get("view");
  return asked === "mobile" || (asked !== "web" && saved === "mobile");
}

function savedView(): boolean {
  if (Platform.OS !== "web" || typeof window === "undefined") return false;
  try {
    const mobile = firstView(window.location.search, localStorage.getItem(VIEW));
    localStorage.setItem(VIEW, mobile ? "mobile" : "web");
    return mobile;
  } catch {
    return firstView(window.location.search, null); // The browser keeps nothing.
  }
}

/** Whether someone on a laptop chose to see the phone app. */
export const useMobileView = create<{ on: boolean }>(() => ({ on: savedView() }));

export function setMobileView(on: boolean): void {
  useMobileView.setState({ on });
  try {
    localStorage.setItem(VIEW, on ? "mobile" : "web");
  } catch {
    // It still changes, until the page loads again.
  }
}

/** A phone's browser is narrow already, so there is nothing to switch. */
export const useCanSwitchView = (): boolean => useWindowDimensions().width >= 768 && Platform.OS === "web" && !SHOW_APP;

/**
 * The installed app keeps one layout. In a browser it depends on the width of the window.
 *
 * @param mobile the person chose the phone app's layout on a laptop
 */
export function layoutFor(os: string, width: number, mobile = false): Layout {
  if (os !== "web" || (mobile && width >= 768)) return "app";
  return width >= 1100 ? "wide" : width >= 768 ? "medium" : "narrow";
}

export function useLayout(): Layout {
  const mobile = useMobileView((st) => st.on);
  return layoutFor(SHOW_APP ? "app" : Platform.OS, useWindowDimensions().width, mobile);
}

/** Pages with their own frame, without the website's menu and top bar. */
const SIGN_IN = ["/welcome", "/account", "/google", "/reset"];
export const hasMenu = (layout: Layout, path: string) => layout !== "app" && !SIGN_IN.includes(path);

/** Pages with their own buttons at the bottom, and a way back at the top. */
const OWN_BOTTOM = ["/workout", "/warmup", "/exercises"];
/** The row of icons at the bottom, in a phone's browser. The installed app has its own tabs. */
export const hasBottomBar = (layout: Layout, path: string) => layout === "narrow" && hasMenu(layout, path) && !OWN_BOTTOM.includes(path);

/** False when the page stays at phone width: the installed app, and signing in on a phone's browser. */
export const usesWholeWindow = (layout: Layout, path: string) => layout === "medium" || layout === "wide" || hasMenu(layout, path);
