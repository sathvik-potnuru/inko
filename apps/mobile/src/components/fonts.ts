/**
 * The font files. Custom fonts on Android ignore fontWeight, so each weight is
 * its own file with its own name.
 *
 * Noto Sans and its Telugu are loaded at start, because every screen may need
 * them. The others are loaded only when someone chooses one, so nobody waits for
 * fonts they don't use.
 */
import { loadAsync } from "expo-font";
import { NotoSans_400Regular } from "@expo-google-fonts/noto-sans/400Regular";
import { NotoSans_500Medium } from "@expo-google-fonts/noto-sans/500Medium";
import { NotoSans_600SemiBold } from "@expo-google-fonts/noto-sans/600SemiBold";
import { NotoSans_700Bold } from "@expo-google-fonts/noto-sans/700Bold";
import { NotoSans_800ExtraBold } from "@expo-google-fonts/noto-sans/800ExtraBold";
import { NotoSansTelugu_400Regular } from "@expo-google-fonts/noto-sans-telugu/400Regular";
import { NotoSansTelugu_500Medium } from "@expo-google-fonts/noto-sans-telugu/500Medium";
import { NotoSansTelugu_600SemiBold } from "@expo-google-fonts/noto-sans-telugu/600SemiBold";
import { NotoSansTelugu_700Bold } from "@expo-google-fonts/noto-sans-telugu/700Bold";
import { NotoSansTelugu_800ExtraBold } from "@expo-google-fonts/noto-sans-telugu/800ExtraBold";
import { Geist_400Regular } from "@expo-google-fonts/geist/400Regular";
import { Geist_500Medium } from "@expo-google-fonts/geist/500Medium";
import { Geist_600SemiBold } from "@expo-google-fonts/geist/600SemiBold";
import { Geist_700Bold } from "@expo-google-fonts/geist/700Bold";
import { Geist_800ExtraBold } from "@expo-google-fonts/geist/800ExtraBold";
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { Inter_800ExtraBold } from "@expo-google-fonts/inter/800ExtraBold";
import { Nunito_400Regular } from "@expo-google-fonts/nunito/400Regular";
import { Nunito_500Medium } from "@expo-google-fonts/nunito/500Medium";
import { Nunito_600SemiBold } from "@expo-google-fonts/nunito/600SemiBold";
import { Nunito_700Bold } from "@expo-google-fonts/nunito/700Bold";
import { Nunito_800ExtraBold } from "@expo-google-fonts/nunito/800ExtraBold";
import { Poppins_400Regular } from "@expo-google-fonts/poppins/400Regular";
import { Poppins_500Medium } from "@expo-google-fonts/poppins/500Medium";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import { Poppins_700Bold } from "@expo-google-fonts/poppins/700Bold";
import { Poppins_800ExtraBold } from "@expo-google-fonts/poppins/800ExtraBold";
import { Lora_400Regular } from "@expo-google-fonts/lora/400Regular";
import { Lora_500Medium } from "@expo-google-fonts/lora/500Medium";
import { Lora_600SemiBold } from "@expo-google-fonts/lora/600SemiBold";
import { Lora_700Bold } from "@expo-google-fonts/lora/700Bold";
import { SofiaSansExtraCondensed_800ExtraBold } from "@expo-google-fonts/sofia-sans-extra-condensed/800ExtraBold";
import type { FontId, Weight } from "../lib/lettering";

type Files = Record<string, number | string>;

const FILES: Record<Exclude<FontId, "system"> | "telugu", Files> = {
  noto: { NotoSans_400Regular, NotoSans_500Medium, NotoSans_600SemiBold, NotoSans_700Bold, NotoSans_800ExtraBold },
  telugu: { NotoSansTelugu_400Regular, NotoSansTelugu_500Medium, NotoSansTelugu_600SemiBold, NotoSansTelugu_700Bold, NotoSansTelugu_800ExtraBold },
  geist: { Geist_400Regular, Geist_500Medium, Geist_600SemiBold, Geist_700Bold, Geist_800ExtraBold },
  inter: { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold },
  nunito: { Nunito_400Regular, Nunito_500Medium, Nunito_600SemiBold, Nunito_700Bold, Nunito_800ExtraBold },
  poppins: { Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold, Poppins_800ExtraBold },
  lora: { Lora_400Regular, Lora_500Medium, Lora_600SemiBold, Lora_700Bold },
};

/** Loaded once at start (see app/_layout.tsx). */
export const startFonts: Files = { ...FILES.noto, ...FILES.telugu, SofiaSansExtraCondensed_800ExtraBold };

/** The tall, narrow letters for titles and big numbers, like the ones cast into a weight plate. */
export const PLATE_FACE = { fontFamily: "SofiaSansExtraCondensed_800ExtraBold", fontWeight: undefined } as const;

const NAME: Record<keyof typeof FILES, string> = { noto: "NotoSans", geist: "Geist", telugu: "NotoSansTelugu", inter: "Inter", nunito: "Nunito", poppins: "Poppins", lora: "Lora" };
const ENDING: Record<Weight, string> = { 400: "400Regular", 500: "500Medium", 600: "600SemiBold", 700: "700Bold", 800: "800ExtraBold" };

/** The style that draws a font at a weight. The device's own font understands fontWeight; ours need the right file. */
export function face(font: FontId | "telugu", weight: Weight): { fontFamily: string | undefined; fontWeight: `${Weight}` | undefined } {
  if (font === "system") return { fontFamily: undefined, fontWeight: `${weight}` };
  // Lora has no ExtraBold.
  const file = font === "lora" && weight === 800 ? 700 : weight;
  return { fontFamily: `${NAME[font]}_${ENDING[file]}`, fontWeight: undefined };
}

/** Gets a font ready to use. Returns false when it couldn't be loaded, such as on the website without internet. */
export async function loadFont(font: FontId): Promise<boolean> {
  if (font === "system") return true;
  try {
    await loadAsync(FILES[font]);
    return true;
  } catch {
    return false;
  }
}
