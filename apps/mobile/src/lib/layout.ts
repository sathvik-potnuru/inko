/** Which arrangement a page uses. The rules are in .claude/skills/inko-layouts/SKILL.md. */
import { Platform, useWindowDimensions } from "react-native";
import { isEmbedded, SHOWCASE_PATH } from "./embed";

/** "app" is the installed app. The others are the website, by the width of the window. */
/** The bar at the top of the website. */
export const TOP_BAR = 64;

export type Layout = "app" | "narrow" | "medium" | "wide";

/** Shows the phone app's layout in a browser, to try it without a phone. */
const SHOW_APP = process.env.EXPO_PUBLIC_LAYOUT === "app";

/** The installed app keeps one layout. In a browser it depends on the width of the window. */
export function layoutFor(os: string, width: number): Layout {
  if (os !== "web") return "app";
  return width >= 1100 ? "wide" : width >= 768 ? "medium" : "narrow";
}

export function useLayout(): Layout {
  // The showcase's phone shows the app, like a real phone.
  return layoutFor(SHOW_APP || isEmbedded() ? "app" : Platform.OS, useWindowDimensions().width);
}

/** Pages with their own frame, without the website's menu and top bar. */
const OWN_FRAME = ["/welcome", "/account", "/google", "/reset", SHOWCASE_PATH];
export const hasMenu = (layout: Layout, path: string) => layout !== "app" && !OWN_FRAME.includes(path);

/** Pages with their own buttons at the bottom, and a way back at the top. */
const OWN_BOTTOM = ["/workout", "/warmup", "/exercises"];
/** The row of icons at the bottom, in a phone's browser. The installed app has its own tabs. */
export const hasBottomBar = (layout: Layout, path: string) => layout === "narrow" && hasMenu(layout, path) && !OWN_BOTTOM.includes(path);

/** False when the page stays at phone width: the installed app, and signing in on a phone's browser. */
export const usesWholeWindow = (layout: Layout, path: string) =>
  layout === "medium" || layout === "wide" || hasMenu(layout, path) || (layout !== "app" && path === SHOWCASE_PATH);
