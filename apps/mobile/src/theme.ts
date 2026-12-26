import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";

/**
 * Black and ivory. The accent means "do this" or "done", and nothing else.
 *
 * Ivory is too pale to see on a light background. So the light theme turns it
 * around: black buttons with ivory text, and bronze for marks and small text.
 */
const dark = {
  bg: "#0D0D0F",
  card: "#1A1A1E",
  /** Smaller controls that sit on a card. */
  raised: "#2C2C32",
  line: "#36363D",
  text: "#F6F6F8",
  muted: "#A3A3AD",
  /** Days that can't be tapped yet. */
  faint: "#6B6B75",
  /** Main button and streak. Always has `onAccent` text on it. */
  accent: "#F2E2C0",
  onAccent: "#0D0D0F",
  /** Finished days, progress bars and the selected choice. */
  mark: "#F2E2C0",
  onMark: "#0D0D0F",
  /** Small text and icons in the main colour. */
  accentText: "#F2E2C0",
  danger: "#FF7A6B",
};

export type Colors = typeof dark;

const light: Colors = {
  bg: "#F8F5EE",
  card: "#FFFFFF",
  raised: "#ECE6D8",
  line: "#D8D0BE",
  text: "#0D0D0F",
  muted: "#5F5A4E",
  faint: "#A39C8C",
  accent: "#0D0D0F",
  onAccent: "#F2E2C0",
  mark: "#6B5524",
  onMark: "#FFFFFF",
  accentText: "#6B5524",
  danger: "#B3261E",
};

/** Follows the phone's light or dark setting, and changes along with it. */
export function useColors(): Colors {
  return useColorScheme() === "light" ? light : dark;
}

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/** Like StyleSheet.create, but returns a hook that picks the current theme. */
export function themed<T extends Styles>(make: (colors: Colors) => T): () => T {
  const sheets = { light: StyleSheet.create(make(light)), dark: StyleSheet.create(make(dark)) };
  return () => (useColorScheme() === "light" ? sheets.light : sheets.dark) as T;
}

export const fonts = { regular: "Baloo2_500Medium", bold: "Baloo2_700Bold" } as const;

/** Keeps the phone layout readable on a wide browser window. */
export const MAX_WIDTH = 520;
