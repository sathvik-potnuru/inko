/** Which arrangement a page uses. The rules are in .claude/skills/inko-layouts/SKILL.md. */
import { Platform, useWindowDimensions } from "react-native";

/** "app" is the installed app. The others are the website, by the width of the window. */
export type Layout = "app" | "narrow" | "medium" | "wide";

/** Shows the phone app's layout in a browser, to try it without a phone. */
const SHOW_APP = process.env.EXPO_PUBLIC_LAYOUT === "app";

/** The installed app keeps one layout. In a browser it depends on the width of the window. */
export function layoutFor(os: string, width: number): Layout {
  if (os !== "web") return "app";
  return width >= 1100 ? "wide" : width >= 768 ? "medium" : "narrow";
}

export function useLayout(): Layout {
  return layoutFor(SHOW_APP ? "app" : Platform.OS, useWindowDimensions().width);
}

/** Pages with their own frame, without the website's menu and top bar. */
const SIGN_IN = ["/welcome", "/account", "/google"];
export const hasMenu = (layout: Layout, path: string) => layout !== "app" && !SIGN_IN.includes(path);

/** False when the page stays at phone width: the installed app, and signing in on a phone's browser. */
export const usesWholeWindow = (layout: Layout, path: string) => layout === "medium" || layout === "wide" || hasMenu(layout, path);
