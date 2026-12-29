/**
 * The ready-made themes, and how a whole theme is worked out from three colours.
 *
 * A theme needs about 25 colours, but nobody wants to choose 25. So a person
 * picks the background, the text and the accent, and everything else is mixed
 * from those. Cards, for example, are the background with a little of the text
 * colour in it, which looks right on any background.
 *
 * This file has no React Native in it, so the tests can run it directly.
 * theme.ts decides which theme is showing.
 */

export type Scheme = "light" | "dark";

/** The three colours a person can choose, each as #RRGGBB. */
export interface Picks {
  bg: string;
  text: string;
  accent: string;
}
export type PickName = keyof Picks;

const PRESET_IDS = ["inko", "dracula", "catppuccin", "nord", "gruvbox", "tokyo"] as const;
export type PresetId = (typeof PRESET_IDS)[number];

/** What is chosen for light or for dark: a ready-made theme by its id, or the person's own colours. */
export type Look = PresetId | Picks;
/** Light and dark are chosen apart, because colours that suit one rarely suit the other. */
export type Looks = Readonly<Record<Scheme, Look>> & {
  /** The last colours the person saved, kept so that trying a ready-made theme doesn't lose them. */
  readonly own?: Partial<Record<Scheme, Picks>>;
};
export const INKO_LOOKS: Looks = { light: "inko", dark: "inko" };

interface Preset {
  id: PresetId;
  name: string;
  dark: Picks;
  /** Missing when the theme's authors made only a dark one. */
  light?: Picks;
  /** The light one's own name, when it has one. */
  lightName?: string;
}

/**
 * Colours are from each project's own palette. All of them allow this use:
 * Dracula, Catppuccin, Nord and Gruvbox under MIT, Tokyo Night under Apache 2.0.
 */
export const PRESETS: readonly Preset[] = [
  { id: "inko", name: "Inko", dark: { bg: "#0A0A0B", text: "#F4F4F5", accent: "#D4FF3A" }, light: { bg: "#FFFFFF", text: "#0A0A0B", accent: "#3F6212" } },
  { id: "dracula", name: "Dracula", dark: { bg: "#282A36", text: "#F8F8F2", accent: "#BD93F9" }, light: { bg: "#FFFBEB", text: "#1F1F1F", accent: "#644AC9" }, lightName: "Alucard" },
  { id: "catppuccin", name: "Catppuccin", dark: { bg: "#1E1E2E", text: "#CDD6F4", accent: "#CBA6F7" }, light: { bg: "#EFF1F5", text: "#4C4F69", accent: "#8839EF" } },
  { id: "nord", name: "Nord", dark: { bg: "#2E3440", text: "#ECEFF4", accent: "#88C0D0" }, light: { bg: "#ECEFF4", text: "#2E3440", accent: "#5E81AC" } },
  { id: "gruvbox", name: "Gruvbox", dark: { bg: "#282828", text: "#EBDBB2", accent: "#FABD2F" }, light: { bg: "#FBF1C7", text: "#3C3836", accent: "#AF3A03" } },
  { id: "tokyo", name: "Tokyo Night", dark: { bg: "#1A1B26", text: "#C0CAF5", accent: "#7AA2F7" } },
];

const dark = {
  /** Around the phone-width app on a wide screen (web). */
  frame: "#050506",
  bg: "#0A0A0B",
  card: "#151517",
  cardRaised: "#1F1F22",
  border: "#2C2C30",
  text: "#F4F4F5",
  textMuted: "#A1A1AA",
  textFaint: "#7C7C86",
  /** Volt: acid lime, for the main action, the current set and charts. */
  accent: "#D4FF3A",
  accentSoft: "rgba(212, 255, 58, 0.12)",
  onAccent: "#0A0A0B",
  /** Done or better than before. A small signal, never a large area. */
  success: "#3DDC97",
  successSoft: "rgba(61, 220, 151, 0.1)",
  onSuccess: "#0A0A0B",
  danger: "#FF6B6B",
  dangerSoft: "rgba(255, 107, 107, 0.13)",
  onDanger: "#2A0807",
  warmup: "#F5B544",
  drop: "#60A5FA",
  /** Past weeks in the volume chart. This week uses the accent. */
  chartPast: "#4A4A52",
  /** The mic button while it records. */
  recording: "#EF4444",
  onRecording: "#FFFFFF",
  scrim: "rgba(0, 0, 0, 0.7)",
  /** The light behind the exercise figure, from its middle outwards. */
  spot: "#2A2A2F",
  spotEdge: "#121214",
};
export type Colors = typeof dark;

const light: Colors = {
  frame: "#F4F4F5",
  bg: "#FFFFFF",
  card: "#F4F4F5",
  cardRaised: "#E8E8EB",
  border: "#D9D9DE",
  text: "#0A0A0B",
  textMuted: "#52525B",
  textFaint: "#6B6B75",
  /** Lime is unreadable on white, so light uses a deep olive lime. */
  accent: "#3F6212",
  accentSoft: "rgba(63, 98, 18, 0.1)",
  onAccent: "#FFFFFF",
  success: "#15803D",
  successSoft: "rgba(21, 128, 61, 0.09)",
  onSuccess: "#FFFFFF",
  danger: "#B3261E",
  dangerSoft: "rgba(179, 38, 30, 0.09)",
  onDanger: "#FFFFFF",
  warmup: "#8A5A00",
  drop: "#1D5FBF",
  chartPast: "#C4C4CC",
  recording: "#DC2626",
  onRecording: "#FFFFFF",
  scrim: "rgba(0, 0, 0, 0.45)",
  spot: "#2A2A2F",
  spotEdge: "#121214",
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

// ---- Colour maths ----

type RGB = [number, number, number];
const toRgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
const toHex = (rgb: number[]) => `#${rgb.map((n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0")).join("").toUpperCase()}`;

/** `a` with some of `b` in it. 0 gives `a` and 1 gives `b`. */
export function mix(a: string, b: string, amount: number): string {
  const to = toRgb(b);
  return toHex(toRgb(a).map((n, i) => n + (to[i]! - n) * amount));
}

const fade = (hex: string, opacity: number) => `rgba(${toRgb(hex).join(", ")}, ${opacity})`;

/** How bright a colour looks, from 0 (black) to 1 (white). The formula is from the web's accessibility rules (WCAG). */
function brightness(hex: string): number {
  const [r, g, b] = toRgb(hex).map((n) => {
    const c = n / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** How easy one colour is to read on another: 1 is invisible, 21 is black on white. Small text needs 4.5. */
export function contrast(a: string, b: string): number {
  const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** Black or white, whichever reads better on this colour. */
export const inkOn = (hex: string): string => (contrast(hex, "#0D0D0F") >= contrast(hex, "#FFFFFF") ? "#0D0D0F" : "#FFFFFF");

/** Moves a colour towards black or white in small steps until `ok`. A colour that's already fine comes back as it was. */
function nudge(hex: string, towards: string, ok: (hex: string) => boolean): string {
  for (let step = 0; step < 50; step++) {
    const next = step === 0 ? hex : mix(hex, towards, step / 50);
    if (ok(next)) return next;
  }
  return towards;
}

/** Makes a dark colour as bright as its hue can be, in small steps, before any white goes in. So dark violet becomes violet and not grey. */
function brighten(hex: string, ok: (hex: string) => boolean): string {
  const { h, s, v } = toHsv(hex);
  for (let step = 0; step <= 25; step++) {
    const next = step === 0 ? hex : fromHsv({ h, s, v: v + ((1 - v) * step) / 25 });
    if (ok(next)) return next;
  }
  return nudge(fromHsv({ h, s, v: 1 }), "#FFFFFF", ok);
}

/** Reads "#abc", "abc" or "AABBCC" as #RRGGBB. Null when it isn't a colour. */
export function parseHex(text: string): string | null {
  const digits = text.trim().replace(/^#/, "");
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(digits)) return null;
  const six = digits.length === 3 ? [...digits].map((d) => d + d).join("") : digits;
  return `#${six.toUpperCase()}`;
}

/** Hue 0 to 360, and strength and brightness 0 to 1: what the sliders move. */
export interface Hsv {
  h: number;
  s: number;
  v: number;
}

export function toHsv(hex: string): Hsv {
  const [r, g, b] = toRgb(hex).map((n) => n / 255) as RGB;
  const v = Math.max(r, g, b);
  const range = v - Math.min(r, g, b);
  const side = range === 0 ? 0 : v === r ? ((g - b) / range + 6) % 6 : v === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return { h: side * 60, s: v === 0 ? 0 : range / v, v };
}

export function fromHsv({ h, s, v }: Hsv): string {
  const part = (n: number) => {
    const k = (n + h / 60) % 6;
    return (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))) * 255;
  };
  return toHex([part(5), part(3), part(1)]);
}

// ---- Building a theme ----

export interface BuiltTheme {
  colors: Colors;
  muscles: Record<string, string>;
  /** Which of the three picks had to change to stay readable, for telling the person. */
  adjusted: PickName[];
}

/**
 * Works out a whole theme from three colours, and makes sure it can be read.
 *
 * A dark theme needs a dark background and a light one a light background,
 * because the gym drawings, the keyboard and the status bar follow the mode. A
 * colour that's too weak is moved towards black or white only as far as needed,
 * so it stays close to what was picked.
 */
export function buildTheme(scheme: Scheme, picks: Picks): BuiltTheme {
  const isDark = scheme === "dark";
  const base = isDark ? dark : light;
  /** Away from the background: what makes a colour stand out more. */
  const away = isDark ? "#FFFFFF" : "#000000";

  const bg = nudge(picks.bg, isDark ? "#000000" : "#FFFFFF", (c) => (isDark ? brightness(c) <= 0.06 : brightness(c) >= 0.7));
  const text = nudge(picks.text, away, (c) => contrast(c, bg) >= 7 && contrast(c, mix(bg, c, 0.14)) >= 4.5);
  const card = mix(bg, text, 0.07);
  const cardRaised = mix(bg, text, 0.14);
  /** Strong enough for small words on all of these. A card can be darker than the page when the picks are unusual. */
  const readable = (hex: string, ...on: string[]) => nudge(hex, away, (c) => on.every((under) => contrast(c, under) >= 4.5));
  const onCard = (hex: string) => readable(hex, bg, card);

  const strong = (c: string) => contrast(c, bg) >= 4.5 && contrast(c, card) >= 4.5;
  const accent = isDark ? brighten(picks.accent, strong) : onCard(picks.accent);
  const success = onCard(base.success);
  const danger = onCard(base.danger);
  const muscles = Object.fromEntries(Object.entries(isDark ? darkMuscles : lightMuscles).map(([id, hex]) => [id, onCard(hex)]));

  const colors: Colors = {
    ...base,
    frame: isDark ? mix(bg, "#000000", 0.3) : cardRaised,
    bg,
    card,
    cardRaised,
    border: mix(bg, text, 0.2),
    text,
    textMuted: readable(mix(text, bg, 0.3), bg, card, cardRaised),
    textFaint: readable(mix(text, bg, 0.45), bg),
    accent,
    accentSoft: fade(accent, 0.13),
    onAccent: inkOn(accent),
    success,
    successSoft: fade(success, 0.1),
    onSuccess: inkOn(success),
    danger,
    dangerSoft: fade(danger, 0.12),
    onDanger: inkOn(danger),
    warmup: onCard(base.warmup),
    drop: onCard(base.drop),
    chartPast: mix(bg, accent, 0.45),
    // In dark it fades into the page, so it has to be lighter than the page. In light it's a dark picture of its own.
    ...(isDark ? { spot: mix(bg, text, 0.16), spotEdge: mix(bg, text, 0.05) } : null),
  };
  const adjusted = (["bg", "text", "accent"] as const).filter((name) => colors[name] !== picks[name].toUpperCase());
  return { colors, muscles, adjusted };
}

/** A ready-made theme's three colours. One without a light version uses Inko's. */
export function presetPicks(id: PresetId, scheme: Scheme): Picks {
  const preset = PRESETS.find((p) => p.id === id) ?? PRESETS[0]!;
  return preset[scheme] ?? PRESETS[0]![scheme]!;
}

/** The ready-made themes that exist for this mode. */
export const presetsFor = (scheme: Scheme) => PRESETS.filter((p) => p[scheme]);

export const picksOf = (look: Look, scheme: Scheme): Picks => (typeof look === "string" ? presetPicks(look, scheme) : look);

export function lookName(look: Look, scheme: Scheme): string {
  if (typeof look !== "string") return "Your own";
  const preset = presetsFor(scheme).find((p) => p.id === look) ?? PRESETS[0]!;
  return (scheme === "light" && preset.lightName) || preset.name;
}

/** Inko's own two themes were chosen by hand, so they're used exactly as they are and never worked out. */
export function themeFor(scheme: Scheme, look: Look): BuiltTheme {
  if (look === "inko" || (typeof look === "string" && !presetsFor(scheme).some((p) => p.id === look))) {
    return { colors: scheme === "dark" ? dark : light, muscles: scheme === "dark" ? darkMuscles : lightMuscles, adjusted: [] };
  }
  return buildTheme(scheme, picksOf(look, scheme));
}

function parseLook(value: unknown): Look {
  if (typeof value === "string") return PRESET_IDS.find((id) => id === value) ?? "inko";
  if (typeof value !== "object" || value === null) return "inko";
  const { bg, text, accent } = value as Record<string, unknown>;
  const [b, t, a] = [bg, text, accent].map((c) => (typeof c === "string" ? parseHex(c) : null));
  return b && t && a ? { bg: b, text: t, accent: a } : "inko";
}

/** Reads what was saved on the phone. Anything broken becomes Inko's own theme, so the app always opens. */
export function parseLooks(saved: string | null | undefined): Looks {
  try {
    const value = JSON.parse(saved ?? "null") as (Partial<Record<Scheme, unknown>> & { own?: Partial<Record<Scheme, unknown>> | null }) | null;
    const own: Partial<Record<Scheme, Picks>> = {};
    for (const scheme of ["light", "dark"] as const) {
      const look = parseLook(value?.own?.[scheme]);
      if (typeof look !== "string") own[scheme] = look;
    }
    return { light: parseLook(value?.light), dark: parseLook(value?.dark), ...(own.light || own.dark ? { own } : null) };
  } catch {
    return INKO_LOOKS;
  }
}

/** Colours to tap instead of dragging: one row of six. Each one suits its mode. */
export const SWATCHES: Record<Scheme, Record<PickName, readonly string[]>> = {
  dark: {
    accent: ["#D4FF3A", "#FABD2F", "#FF9F6B", "#FF8FA3", "#CBA6F7", "#7AA2F7"],
    bg: ["#000000", "#1D1D1D", "#1A1B26", "#1E1E2E", "#13231C", "#2A1A1F"],
    text: ["#FFFFFF", "#F6F6F8", "#F2E2C0", "#EBDBB2", "#CDD6F4", "#D5E8DC"],
  },
  light: {
    accent: ["#3F6212", "#A8480C", "#B02A5E", "#8839EF", "#1D5FBF", "#0B6E66"],
    bg: ["#FFFFFF", "#FFFBEB", "#FBF1C7", "#EFF1F5", "#EAF4EE", "#FBEFF2"],
    text: ["#000000", "#0D0D0F", "#3C3836", "#2E3440", "#2B2140", "#1C3328"],
  },
};
