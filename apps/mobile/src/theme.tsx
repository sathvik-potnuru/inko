import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, use, useEffect, useMemo, useState, type ReactNode } from "react";
import { Appearance, Platform, StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";

/**
 * Black and ivory. The accent means "do this" or "done", and nothing else.
 *
 * Dark mode is black with ivory buttons. Ivory is too pale to see on white, so
 * light mode uses bronze, a darker shade of the same colour.
 */
const dark = {
  bg: "#000000",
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
  bg: "#FFFFFF",
  card: "#F8F5EE",
  raised: "#ECE6D8",
  line: "#D8D0BE",
  text: "#0D0D0F",
  muted: "#5F5A4E",
  faint: "#A39C8C",
  accent: "#6B5524",
  onAccent: "#FFFFFF",
  mark: "#6B5524",
  onMark: "#FFFFFF",
  accentText: "#6B5524",
  danger: "#B3261E",
};

export type Scheme = "light" | "dark";
/** "auto" follows the phone's own setting. */
export type ThemeChoice = Scheme | "auto";

interface Theme {
  scheme: Scheme;
  choice: ThemeChoice;
  choose: (choice: ThemeChoice) => void;
  /** False until the saved choice is read, to avoid a flash of the wrong theme. */
  ready: boolean;
}

const KEY = "inko.theme";
const ThemeContext = createContext<Theme | null>(null);

export function useTheme(): Theme {
  const theme = use(ThemeContext);
  if (!theme) throw new Error("useTheme needs ThemeProvider above it");
  return theme;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const phone = useColorScheme() === "light" ? "light" : "dark";
  const [choice, setChoice] = useState<ThemeChoice>("auto");
  const [ready, setReady] = useState(false);
  const scheme = choice === "auto" ? phone : choice;

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((saved) => {
        if (saved === "light" || saved === "dark") setChoice(saved);
      })
      .catch(() => {}) // "auto" is a fine fallback
      .finally(() => setReady(true));
  }, []);

  // Also tells the system, so that keyboards and scroll bars match.
  useEffect(() => {
    if (!ready) return;
    if (Platform.OS === "web") {
      document.documentElement.style.colorScheme = choice === "auto" ? "" : choice;
    } else {
      Appearance.setColorScheme(choice === "auto" ? "unspecified" : choice);
    }
  }, [choice, ready]);

  const theme = useMemo<Theme>(() => ({
    scheme,
    choice,
    ready,
    choose: (next) => {
      setChoice(next);
      AsyncStorage.setItem(KEY, next).catch(() => {}); // still applies until the app closes
    },
  }), [scheme, choice, ready]);
  return <ThemeContext value={theme}>{children}</ThemeContext>;
}

export function useColors(): Colors {
  return useTheme().scheme === "light" ? light : dark;
}

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/** Like StyleSheet.create, but returns a hook that picks the current theme. */
export function themed<T extends Styles>(make: (colors: Colors) => T): () => T {
  const sheets = { light: StyleSheet.create(make(light)), dark: StyleSheet.create(make(dark)) };
  return () => sheets[useTheme().scheme] as T;
}

export const fonts = { regular: "Baloo2_500Medium", bold: "Baloo2_700Bold" } as const;

/** Keeps the phone layout readable on a wide browser window. */
export const MAX_WIDTH = 520;
