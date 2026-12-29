/**
 * Text and TextInput in the font, font style and font size the person chose.
 * Inko's own is Noto Sans, which also has Hindi letters. Words with Telugu in
 * them use Noto Sans Telugu, which matches. Every screen imports Text and
 * TextInput from here, not from react-native.
 */
import { createContext, useContext, type ReactNode } from "react";
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps, type TextStyle } from "react-native";
import { fontOf, INKO_LETTERING, sized, weightFor, type FontId, type Lettering } from "../lib/lettering";
import { face } from "./fonts";

let current: Lettering = INKO_LETTERING;

/** Called by app/_layout.tsx before it draws the screens. It draws them all again when this changes. */
export function setLettering(next: Lettering): void {
  current = next;
}

/** The font a style's weight asks for, for the few places that can't use Text. */
export const faceFor = (weight: TextStyle["fontWeight"], words = "", font: FontId = current.font) => face(fontOf(words, font), weightFor(weight, current.style));

/** Sizes to draw. Without a size of its own, `usual` is used, so that text also grows. */
function sizes(flat: TextStyle, usual?: number) {
  const asked = flat.fontSize ?? usual;
  if (current.size === "normal" || asked === undefined) return null;
  const fontSize = sized(asked, current.size);
  return { fontSize, ...(typeof flat.lineHeight === "number" ? { lineHeight: (flat.lineHeight * fontSize) / asked } : null) };
}

/** Text sized by its screen's width is 0 until that's measured, and Android closes the app for a size of 0. */
const unmeasured = (flat: TextStyle) => (flat.fontSize !== undefined && !(Number(flat.fontSize) > 0) ? { fontSize: 1, lineHeight: undefined } : null);

const wordsIn = (children: ReactNode) => [children].flat().filter((c) => typeof c === "string").join(" ");

// Text inside Text inherits its parent's font unless it sets its own weight.
const Nested = createContext(false);

/**
 * @param font draws these words in another font, for the list of fonts to choose from
 * @param brand the name "inko", which is a logo and never changes its font or size
 * @param steady keeps its size, for the names in the bottom bar, which have no room to grow
 */
export function Text({ style, font, brand, steady, ...rest }: TextProps & { font?: FontId; brand?: boolean; steady?: boolean }) {
  const nested = useContext(Nested);
  const flat = StyleSheet.flatten(style) ?? {};
  // The phone's own font size setting mustn't change these either: the logo is placed by its measurements.
  if (brand) return <RNText {...rest} allowFontScaling={false} style={[flat, face("noto", weightFor(flat.fontWeight, "normal")), unmeasured(flat)]} />;
  const words = wordsIn(rest.children);
  const own = flat.fontWeight != null || !nested || fontOf(words, "inter") !== "inter";
  const text = <RNText {...rest} allowFontScaling={!steady} style={[flat, !steady && sizes(flat, nested ? undefined : 14), own && faceFor(flat.fontWeight, words, font), unmeasured(flat)]} />;
  return nested ? text : <Nested.Provider value={true}>{text}</Nested.Provider>;
}

export function TextInput({ style, ...rest }: TextInputProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  return <RNTextInput {...rest} style={[flat, sizes(flat, 14), faceFor(flat.fontWeight, rest.value ?? "")]} />;
}
