/**
 * Text and TextInput with Inko's font, Baloo 2. It has Hindi and English
 * letters, so both look alike. Telugu needs its own file, Baloo Tammudu 2
 * (`TELUGU` below). Custom fonts on Android ignore fontWeight, so
 * the weight in a style picks the matching Baloo file instead. Every screen
 * imports Text and TextInput from here, not from react-native.
 */
import { Baloo2_500Medium } from "@expo-google-fonts/baloo-2/500Medium";
import { Baloo2_600SemiBold } from "@expo-google-fonts/baloo-2/600SemiBold";
import { Baloo2_700Bold } from "@expo-google-fonts/baloo-2/700Bold";
import { Baloo2_800ExtraBold } from "@expo-google-fonts/baloo-2/800ExtraBold";
import { BalooTammudu2_500Medium } from "@expo-google-fonts/baloo-tammudu-2/500Medium";
import { BalooTammudu2_800ExtraBold } from "@expo-google-fonts/baloo-tammudu-2/800ExtraBold";
import { createContext, useContext } from "react";
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from "react-native";

/** Font files to load once at start (see app/_layout.tsx). */
export const fontFiles = {
  Baloo2_500Medium,
  Baloo2_600SemiBold,
  Baloo2_700Bold,
  Baloo2_800ExtraBold,
  BalooTammudu2_500Medium,
  BalooTammudu2_800ExtraBold,
};

/** Font names for Telugu text. A `fontFamily` in a style is used as it is. */
export const TELUGU = { text: "BalooTammudu2_500Medium", title: "BalooTammudu2_800ExtraBold" } as const;

// Baloo's Regular is thin at small sizes, so normal text uses Medium.
const FAMILY: Record<string, keyof typeof fontFiles> = {
  "400": "Baloo2_500Medium",
  "500": "Baloo2_500Medium",
  "600": "Baloo2_600SemiBold",
  "700": "Baloo2_700Bold",
  "800": "Baloo2_800ExtraBold",
};

function family(weight: unknown): string {
  const w = weight === "bold" ? "700" : weight === "normal" || weight == null ? "400" : String(weight);
  return FAMILY[w] ?? (Number(w) >= 700 ? FAMILY["700"]! : FAMILY["400"]!);
}

// Text inside Text inherits its parent's font unless it sets its own weight.
const Nested = createContext(false);

export function Text({ style, ...rest }: TextProps) {
  const nested = useContext(Nested);
  const flat = StyleSheet.flatten(style) ?? {};
  const font =
    flat.fontWeight != null || flat.fontFamily != null || !nested
      ? { fontFamily: flat.fontFamily ?? family(flat.fontWeight), fontWeight: undefined }
      : null;
  const text = <RNText {...rest} style={[flat, font]} />;
  return nested ? text : <Nested.Provider value={true}>{text}</Nested.Provider>;
}

export function TextInput({ style, ...rest }: TextInputProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  return <RNTextInput {...rest} style={[flat, { fontFamily: family(flat.fontWeight), fontWeight: undefined }]} />;
}
