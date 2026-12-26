/**
 * Text and TextInput with Inko's font (Inter). Custom fonts on Android ignore
 * fontWeight, so the weight in a style picks the matching Inter file instead.
 * Every screen imports Text and TextInput from here, not from react-native.
 */
import { createContext, useContext } from "react";
import { StyleSheet, Text as RNText, TextInput as RNTextInput, type TextInputProps, type TextProps } from "react-native";

const FAMILY: Record<string, string> = {
  "400": "Inter_400Regular",
  "500": "Inter_500Medium",
  "600": "Inter_600SemiBold",
  "700": "Inter_700Bold",
  "800": "Inter_800ExtraBold",
};

/** Font files to load once at start (see app/_layout.tsx). */
export { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from "@expo-google-fonts/inter";

function family(weight: unknown): string {
  const w = weight === "bold" ? "700" : weight === "normal" || weight == null ? "400" : String(weight);
  return FAMILY[w] ?? (Number(w) >= 700 ? FAMILY["700"]! : FAMILY["400"]!);
}

// Text inside Text inherits its parent's font unless it sets its own weight.
const Nested = createContext(false);

export function Text({ style, ...rest }: TextProps) {
  const nested = useContext(Nested);
  const flat = StyleSheet.flatten(style) ?? {};
  const font = flat.fontWeight != null || !nested ? { fontFamily: family(flat.fontWeight), fontWeight: undefined } : null;
  const text = <RNText {...rest} style={[flat, font]} />;
  return nested ? text : <Nested.Provider value={true}>{text}</Nested.Provider>;
}

export function TextInput({ style, ...rest }: TextInputProps) {
  const flat = StyleSheet.flatten(style) ?? {};
  return <RNTextInput {...rest} style={[flat, { fontFamily: family(flat.fontWeight), fontWeight: undefined }]} />;
}
