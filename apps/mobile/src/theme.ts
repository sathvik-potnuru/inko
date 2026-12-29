/**
 * Inko's two themes. Every colour in the app comes from here.
 *
 * Dark is black with ivory; light is white and ivory with bronze, because ivory
 * is too pale to see on white. Ivory or bronze means "do this", and green means
 * "done" or "better". The other colours are only for warnings, set types and
 * muscle groups. The rules are in skills.md.
 *
 * `colors`, `font`, `muscleColors` and `themedStyles` always give the current
 * theme's values. app/_layout.tsx redraws the screens when the theme changes,
 * so read them while drawing and never copy them into a constant at the top of
 * a file.
 */
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";

export type Scheme = "light" | "dark";
/** "auto" follows the phone's own setting. */
export type ThemeChoice = Scheme | "auto";

const dark = {
  /** Around the phone-width app on a wide screen (web). */
  frame: "#000000",
  bg: "#000000",
  card: "#1A1A1E",
  cardRaised: "#2C2C32",
  border: "#36363D",
  text: "#F6F6F8",
  textMuted: "#A3A3AD",
  textFaint: "#7E7E88",
  accent: "#F2E2C0",
  accentSoft: "rgba(242, 226, 192, 0.12)",
  onAccent: "#0D0D0F",
  /** Done or better than before. A small signal, never a large area. */
  success: "#A8F0D0",
  successSoft: "rgba(168, 240, 208, 0.1)",
  danger: "#FF7A6B",
  dangerSoft: "rgba(255, 122, 107, 0.13)",
  onDanger: "#2A0807",
  warmup: "#E8B04B",
  drop: "#6FA8F5",
  /** Past weeks in the volume chart. This week uses the accent. */
  chartPast: "#6E675A",
  /** The mic button while it records. */
  recording: "#C8322F",
  onRecording: "#FFFFFF",
  scrim: "rgba(0, 0, 0, 0.7)",
};
type Colors = typeof dark;

const light: Colors = {
  frame: "#ECE6D8",
  bg: "#FFFFFF",
  card: "#F8F5EE",
  cardRaised: "#ECE6D8",
  border: "#D8D0BE",
  text: "#0D0D0F",
  textMuted: "#5F5A4E",
  textFaint: "#7A7364",
  accent: "#6B5524",
  accentSoft: "rgba(242, 226, 192, 0.6)",
  onAccent: "#FFFFFF",
  success: "#1E6B4B",
  successSoft: "rgba(30, 107, 75, 0.09)",
  danger: "#B3261E",
  dangerSoft: "rgba(179, 38, 30, 0.09)",
  onDanger: "#FFFFFF",
  warmup: "#8A5A00",
  drop: "#1D5FBF",
  chartPast: "#CDBF9C",
  recording: "#C8322F",
  onRecording: "#FFFFFF",
  scrim: "rgba(0, 0, 0, 0.45)",
};

/** Colour for each muscle group in charts and tags. */
export const darkMuscles: Record<string, string> = {
  chest: "#FF7A4D",
  back: "#6FA8F5",
  legs: "#7BC74D",
  shoulders: "#E8B04B",
  arms: "#C58AF0",
  core: "#4CC9C0",
  cardio: "#F07FA8",
};
const lightMuscles: Record<string, string> = {
  chest: "#B93A0B",
  back: "#1D5FBF",
  legs: "#3A741B",
  shoulders: "#8A5A00",
  arms: "#7A3BB0",
  core: "#0B6E66",
  cardio: "#B02A5E",
};

let current: Scheme = "dark";

/** Called by app/_layout.tsx before it draws the screens. */
export function setScheme(scheme: Scheme) {
  current = scheme;
}

/** Whether the dark colours are showing. */
export const isDark = () => current === "dark";

/** An object whose values are looked up in the current theme each time they're read. */
function live<T extends object>(keys: string[], values: () => T): T {
  const out = {};
  for (const key of keys) Object.defineProperty(out, key, { enumerable: true, get: () => values()[key as keyof T] });
  return out as T;
}

/** The dark colours, whatever the theme: the website's showcase page is always dark. */
export const darkColors: Readonly<Colors> = dark;

export const colors: Readonly<Colors> = live(Object.keys(dark), () => (current === "light" ? light : dark));
export const muscleColors: Readonly<Record<string, string>> = live(Object.keys(darkMuscles), () =>
  current === "light" ? lightMuscles : darkMuscles,
);

type AnyStyle = ViewStyle | TextStyle | ImageStyle;

/** Like StyleSheet.create, but made once for each theme. */
export function themedStyles<const T extends Record<string, AnyStyle>>(make: () => T): T {
  const made: Partial<Record<Scheme, T>> = {};
  const styles = () => (made[current] ??= StyleSheet.create(make()) as T);
  return live(Object.keys(styles()), styles);
}

/** The installed app never grows wider than a large phone. Wider screens show it centred. */
export const MAX_WIDTH = 440;
/** The website's pages stop here, so lines and cards never get too long. */
export const MAX_PAGE = 1440;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, pill: 999 } as const;

export const font = themedStyles(() => ({
  title: { fontSize: 22, fontWeight: "800", color: colors.text, letterSpacing: -0.3 },
  /** The one big number on a card. */
  display: { fontSize: 52, lineHeight: 62, fontWeight: "800", color: colors.text, letterSpacing: -2, fontVariant: ["tabular-nums"] },
  heading: { fontSize: 17, fontWeight: "700", color: colors.text, letterSpacing: -0.2 },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  small: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  tiny: { fontSize: 11, color: colors.textMuted, fontWeight: "600", letterSpacing: 0.4 },
  number: { fontVariant: ["tabular-nums"] },
}));

/** Colours for the gym picture on Home and the sign-in pages, which is dark in both themes. */
export const scene = { bg: "#000000", text: "#F6F6F8", ball: "#F2E2C0", shine: "#FFFFFF", shade: "#8F8264", muted: "#B9B6AE", glass: "rgba(0, 0, 0, 0.55)", line: "rgba(255, 255, 255, 0.22)" };

/** Materials for the equipment drawings, light to dark. The same in both themes. */
export const equipmentArt = {
  tile: ["#3A372E", "#1B1A16", "#0C0B09"],
  steel: ["#FFFFFF", "#B9BBC4", "#5B5D66"],
  steelHigh: "#E4E5EA",
  steelLow: "#6A6C75",
  rubber: ["#8E9099", "#4A4B52", "#1E1E22"],
  bronze: ["#D8B878", "#8C6D34", "#443312"],
  dark: "#050505",
  shine: "#FFFFFF",
  // The gym floor on Train: each has its top, left and right side.
  floor: "#26241F",
  floorLine: "#38352C",
  slab: ["#26241F", "#171612", "#0C0B09"],
  iron: ["#8E9099", "#5B5D66", "#34353B"],
  black: ["#4A4B52", "#2C2D32", "#17181B"],
  leather: ["#A8854A", "#6B5524", "#443312"],
  // The figure that shows an exercise.
  skin: "#E3CDA4",
  shirt: "#77736A",
  shorts: "#5A574F",
  shoe: "#F6F1E6",
  pad: "#4A3A22",
  padShine: "#8C6D34",
};
