/**
 * The font, font style and font size a person chose. components/Text.tsx uses
 * these for every word in the app, so no screen has to know about them.
 *
 * There's no React Native in here, so the tests can run it directly. The font
 * files themselves are in components/fonts.ts.
 */

export const FONTS = [
  { id: "noto", name: "Noto Sans", hint: "Inko's own" },
  { id: "geist", name: "Geist", hint: "Sharp" },
  { id: "system", name: "System", hint: "This device's font" },
  { id: "inter", name: "Inter", hint: "Clean" },
  { id: "nunito", name: "Nunito", hint: "Rounded" },
  { id: "poppins", name: "Poppins", hint: "Wide" },
  { id: "lora", name: "Lora", hint: "Like a book" },
] as const;
export type FontId = (typeof FONTS)[number]["id"];

/** How heavy the words are. Headings stay heavier than the text around them in all three. */
export const FONT_STYLES = [
  { id: "light", name: "Light" },
  { id: "normal", name: "Normal" },
  { id: "bold", name: "Bold" },
] as const;
export type FontStyleId = (typeof FONT_STYLES)[number]["id"];

export const FONT_SIZES = [
  { id: "small", name: "Small", scale: 0.9 },
  { id: "normal", name: "Normal", scale: 1 },
  { id: "large", name: "Large", scale: 1.1 },
  { id: "largest", name: "Largest", scale: 1.2 },
] as const;
export type FontSizeId = (typeof FONT_SIZES)[number]["id"];

export interface Lettering {
  font: FontId;
  style: FontStyleId;
  size: FontSizeId;
}
export const INKO_LETTERING: Lettering = { font: "noto", style: "normal", size: "normal" };

/** Written as a style's fontFamily, it asks for the plate lettering (theme.ts `plate`). */
export const PLATE = "plate";
/** Other fonts are about this much wider, so words made for the plate lettering are drawn smaller in them and still fit. */
export const PLATE_FALLBACK = 0.68;

/**
 * Whether words can be drawn in the plate lettering. Someone who chose another
 * font gets that font everywhere, and Indian scripts aren't in this one.
 */
export const usesPlate = (words: string, chosen: FontId): boolean => chosen === "noto" && !INDIAN.test(words);

/** The weights we have files for. */
export type Weight = 400 | 500 | 600 | 700 | 800;

/**
 * The weight to draw, from the one a screen asks for.
 *
 * Normal text is Medium (500) because thin letters are hard to read on black.
 */
export function weightFor(asked: unknown, style: FontStyleId): Weight {
  const n = asked === "bold" ? 700 : asked === "normal" || asked == null ? 400 : Number(asked);
  const usual: Weight = n >= 800 ? 800 : n >= 700 ? 700 : n >= 600 ? 600 : 500;
  if (style === "light") return usual === 500 ? 400 : usual === 600 ? 500 : usual === 700 ? 600 : 700;
  if (style === "bold") return usual === 500 ? 600 : usual === 600 ? 700 : 800;
  return usual;
}

/** Above this, letters grow or shrink half as much: the big numbers are easy to read already and must still fit. */
const BIG = 24;
/** Small never makes words smaller than this. */
const SMALLEST = 11;

/** A font size as it should be drawn. */
export function sized(size: number, id: FontSizeId): number {
  const scale = FONT_SIZES.find((s) => s.id === id)!.scale;
  const by = size <= BIG ? size * scale : BIG * scale + (size - BIG) * (1 + (scale - 1) / 2);
  return scale < 1 ? Math.max(Math.min(size, SMALLEST), by) : by;
}

/** Letters the chosen fonts don't have: every Indian script. These always use Noto. */
const INDIAN = /[\u0900-\u0D7F]/;
const TELUGU = /[\u0C00-\u0C7F]/;

/** The font for some words. Hindi or Telugu in the middle of a sentence decides for all of it, so it doesn't mix two fonts. */
export const fontOf = (words: string, chosen: FontId): FontId | "telugu" => (TELUGU.test(words) ? "telugu" : INDIAN.test(words) ? "noto" : chosen);

const pick = <T extends { id: string }>(list: readonly T[], id: unknown, or: T["id"]): T["id"] => list.find((x) => x.id === id)?.id ?? or;

/** Reads what was saved on the phone. Anything broken becomes Inko's own. */
export function parseLettering(saved: string | null | undefined): Lettering {
  try {
    const v = (JSON.parse(saved ?? "null") ?? {}) as Record<string, unknown>;
    return { font: pick(FONTS, v.font, INKO_LETTERING.font), style: pick(FONT_STYLES, v.style, "normal"), size: pick(FONT_SIZES, v.size, "normal") };
  } catch {
    return INKO_LETTERING;
  }
}
