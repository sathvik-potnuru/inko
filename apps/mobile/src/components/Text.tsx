/**
 * Text and TextInput with Inko's font, Noto Sans. It has English and Hindi
 * letters. Text with Telugu in it uses Noto Sans Telugu, which matches. Custom
 * fonts on Android ignore fontWeight, so the weight in a style picks the
 * matching file instead. Every screen imports Text and TextInput from here,
 * not from react-native.
 */
import { NotoSansTelugu_500Medium } from "@expo-google-fonts/noto-sans-telugu/500Medium";
import { NotoSansTelugu_600SemiBold } from "@expo-google-fonts/noto-sans-telugu/600SemiBold";
import { NotoSansTelugu_700Bold } from "@expo-google-fonts/noto-sans-telugu/700Bold";
import { NotoSansTelugu_800ExtraBold } from "@expo-google-fonts/noto-sans-telugu/800ExtraBold";
import { NotoSans_500Medium } from "@expo-google-fonts/noto-sans/500Medium";
import { NotoSans_600SemiBold } from "@expo-google-fonts/noto-sans/600SemiBold";
import { NotoSans_700Bold } from "@expo-google-fonts/noto-sans/700Bold";
import { NotoSans_800ExtraBold } from "@expo-google-fonts/noto-sans/800ExtraBold";
import { createContext, useContext, type ReactNode } from "react";
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from "react-native";

/** Font files to load once at start (see app/_layout.tsx). */
export const fontFiles = {
  NotoSans_500Medium,
  NotoSans_600SemiBold,
  NotoSans_700Bold,
  NotoSans_800ExtraBold,
  NotoSansTelugu_500Medium,
  NotoSansTelugu_600SemiBold,
  NotoSansTelugu_700Bold,
  NotoSansTelugu_800ExtraBold,
};

const TELUGU = /[\u0C00-\u0C7F]/;
const hasTelugu = (children: ReactNode) => [children].flat().some((c) => typeof c === "string" && TELUGU.test(c));

function family(weight: unknown, telugu = false): keyof typeof fontFiles {
  const w = weight === "bold" ? 700 : weight === "normal" || weight == null ? 400 : Number(weight);
  // Normal text uses Medium, which is easier to read on black.
  const file = w >= 800 ? "800ExtraBold" : w >= 700 ? "700Bold" : w >= 600 ? "600SemiBold" : "500Medium";
  return telugu ? `NotoSansTelugu_${file}` : `NotoSans_${file}`;
}

// Text inside Text inherits its parent's font unless it sets its own weight.
const Nested = createContext(false);

export function Text({ style, ...rest }: TextProps) {
  const nested = useContext(Nested);
  const flat = StyleSheet.flatten(style) ?? {};
  const telugu = hasTelugu(rest.children);
  const font =
    flat.fontWeight != null || telugu || !nested ? { fontFamily: family(flat.fontWeight, telugu), fontWeight: undefined } : null;
  // Text sized by its screen's width is 0 until that's measured, and Android closes the app for a size of 0.
  const unmeasured = flat.fontSize !== undefined && !(Number(flat.fontSize) > 0) ? { fontSize: 1, lineHeight: undefined } : null;
  const text = <RNText {...rest} style={[flat, font, unmeasured]} />;
  return nested ? text : <Nested.Provider value={true}>{text}</Nested.Provider>;
}

export function TextInput({ style, ...rest }: TextInputProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  return <RNTextInput {...rest} style={[flat, { fontFamily: family(flat.fontWeight, TELUGU.test(rest.value ?? "")), fontWeight: undefined }]} />;
}
