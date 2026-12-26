import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";

/**
 * Charcoal and lime. Lime means "do this" or "done", and nothing else.
 *
 * Lime is too pale to read on white. So in the light theme it is only ever a
 * fill behind dark text, and `mark` and `accentText` turn olive.
 */
const dark = {
  bg: "#121410",
  card: "#1E211B",
  /** Smaller controls that sit on a card. */
  raised: "#31362B",
  line: "#3A4033",
  text: "#F5F7F0",
  muted: "#A5AC9A",
  /** Days that can't be tapped yet. */
  faint: "#6C7363",
  /** Main button and streak. Always has `onLime` text on it. */
  lime: "#C8F031",
  onLime: "#14180A",
  /** Finished days, progress bars and the selected choice. */
  mark: "#C8F031",
  onMark: "#14180A",
  /** Small text and icons in the main colour. */
  accentText: "#C8F031",
  danger: "#FF7A6B",
};

export type Colors = typeof dark;

const light: Colors = {
  bg: "#F5F7F0",
  card: "#FFFFFF",
  raised: "#E4E9D8",
  line: "#CDD3C0",
  text: "#14180A",
  muted: "#5A6150",
  faint: "#9AA08F",
  lime: "#C8F031",
  onLime: "#14180A",
  mark: "#4D6600",
  onMark: "#FFFFFF",
  accentText: "#4D6600",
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
