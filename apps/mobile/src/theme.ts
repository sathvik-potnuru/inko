/**
 * The theme that's showing. Every colour in the app comes from here.
 *
 * Inko's own dark is black with ivory; its light is white and ivory with bronze,
 * because ivory is too pale to see on white. People can choose another theme or
 * their own colours (lib/themes.ts). In all of them the accent means "do this",
 * and green means "done" or "better". The rules are in skills.md.
 *
 * `colors`, `font`, `muscleColors` and `themedStyles` always give the current
 * theme's values. app/_layout.tsx redraws the screens when the theme changes,
 * so read them while drawing and never copy them into a constant at the top of
 * a file.
 */
import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";
import { PLATE } from "./lib/lettering";
import { darkMuscles, themeFor, type Colors, type Look, type Scheme } from "./lib/themes";

export { darkMuscles, inkOn, type Scheme } from "./lib/themes";
/** "auto" follows the phone's own setting. */
export type ThemeChoice = Scheme | "auto";

let scheme: Scheme = "dark";
let current = themeFor("dark", "inko");
/** Different for every theme, so styles and screens know when to be made again. */
let currentKey = "dark:\"inko\"";

/**
 * Called by app/_layout.tsx before it draws the screens.
 *
 * @returns a key that changes when any colour does
 */
export function setTheme(next: Scheme, look: Look): string {
  const key = `${next}:${JSON.stringify(look)}`;
  if (key !== currentKey) {
    scheme = next;
    current = themeFor(next, look);
    currentKey = key;
  }
  return key;
}

/** Whether a dark theme is showing. */
export const isDark = () => scheme === "dark";

/** An object whose values are looked up in the current theme each time they're read. */
function live<T extends object>(keys: string[], values: () => T): T {
  const out = {};
  for (const key of keys) Object.defineProperty(out, key, { enumerable: true, get: () => values()[key as keyof T] });
  return out as T;
}

/** Inko's own dark colours, whatever the theme: the website's showcase page is always dark. */
export const darkColors: Readonly<Colors> = themeFor("dark", "inko").colors;

export const colors: Readonly<Colors> = live(Object.keys(current.colors), () => current.colors);
export const muscleColors: Readonly<Record<string, string>> = live(Object.keys(darkMuscles), () => current.muscles);

type AnyStyle = ViewStyle | TextStyle | ImageStyle;

/** Like StyleSheet.create, but made again when the theme changes. Only the current theme's styles are kept. */
export function themedStyles<const T extends Record<string, AnyStyle>>(make: () => T): T {
  let made: { key: string; styles: T } | null = null;
  const styles = () => {
    if (made?.key !== currentKey) made = { key: currentKey, styles: StyleSheet.create(make()) as T };
    return made.styles;
  };
  return live(Object.keys(styles()), styles);
}

/** The installed app never grows wider than a large phone. Wider screens show it centred. */
export const MAX_WIDTH = 440;
/** The website's pages stop here, so lines and cards never get too long. */
export const MAX_PAGE = 1440;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 5, md: 8, lg: 10, pill: 999 } as const;

/** The tall, narrow lettering for titles and big numbers. Give it a size and a line height of about the same. */
export const plate = { fontFamily: PLATE, fontWeight: "800" } as const;

export const font = themedStyles(() => ({
  title: { ...plate, fontSize: 36, lineHeight: 40, color: colors.text },
  /** The name of a part of a page. */
  section: { ...plate, fontSize: 25, lineHeight: 30, color: colors.text },
  /** The one big number on a card. */
  display: { ...plate, fontSize: 76, lineHeight: 78, color: colors.text, fontVariant: ["tabular-nums"] },
  heading: { fontSize: 17, fontWeight: "700", color: colors.text, letterSpacing: -0.2 },
  body: { fontSize: 15, color: colors.text, lineHeight: 21 },
  small: { fontSize: 13, color: colors.textMuted, lineHeight: 18 },
  tiny: { fontSize: 11, color: colors.textMuted, fontWeight: "600", letterSpacing: 0.4 },
  number: { fontVariant: ["tabular-nums"] },
}));

/** Colours for the gym picture on Home and the sign-in pages, which is dark in both themes. */
export const scene = { bg: "#000000", text: "#F6F6F8", ball: "#F2E2C0", shine: "#FFFFFF", shade: "#8F8264", muted: "#B9B6AE", glass: "rgba(0, 0, 0, 0.55)", line: "rgba(255, 255, 255, 0.22)" };

/**
 * Enamel paint for the routine posters and the plates on the bar, one for each
 * muscle. The same in every theme, like the equipment: it's paint, not interface.
 * Each is a deeper shade of the muscle's colour in charts.
 */
export const enamel: Readonly<Record<string, string>> = {
  // Dark enough for white letters, like most of the others.
  chest: "#C23B22",
  back: "#2F62B5",
  legs: "#3F7D3A",
  shoulders: "#E3A52C",
  arms: "#7A4BB0",
  core: "#1C8279",
  cardio: "#C24A78",
  /** Workouts for the whole body: bronze, because no muscle has it. */
  full: "#8F6223",
};
/** Weight plates by colour, as in competitions. */
export const platePaint = { red: "#D0342C", blue: "#2F62B5", yellow: "#E8B021", green: "#3F7D3A", white: "#EDEAE2", black: "#4A4B52", steel: "#B9BBC4" } as const;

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
