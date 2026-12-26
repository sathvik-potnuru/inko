import { Baloo2_500Medium } from "@expo-google-fonts/baloo-2/500Medium";
import { Baloo2_700Bold } from "@expo-google-fonts/baloo-2/700Bold";
import { BalooBhai2_500Medium } from "@expo-google-fonts/baloo-bhai-2/500Medium";
import { BalooBhai2_700Bold } from "@expo-google-fonts/baloo-bhai-2/700Bold";
import { BalooBhaina2_500Medium } from "@expo-google-fonts/baloo-bhaina-2/500Medium";
import { BalooBhaina2_700Bold } from "@expo-google-fonts/baloo-bhaina-2/700Bold";
import { BalooChettan2_500Medium } from "@expo-google-fonts/baloo-chettan-2/500Medium";
import { BalooChettan2_700Bold } from "@expo-google-fonts/baloo-chettan-2/700Bold";
import { BalooDa2_500Medium } from "@expo-google-fonts/baloo-da-2/500Medium";
import { BalooDa2_700Bold } from "@expo-google-fonts/baloo-da-2/700Bold";
import { BalooPaaji2_500Medium } from "@expo-google-fonts/baloo-paaji-2/500Medium";
import { BalooPaaji2_700Bold } from "@expo-google-fonts/baloo-paaji-2/700Bold";
import { BalooTamma2_500Medium } from "@expo-google-fonts/baloo-tamma-2/500Medium";
import { BalooTamma2_700Bold } from "@expo-google-fonts/baloo-tamma-2/700Bold";
import { BalooTammudu2_500Medium } from "@expo-google-fonts/baloo-tammudu-2/500Medium";
import { BalooTammudu2_700Bold } from "@expo-google-fonts/baloo-tammudu-2/700Bold";
import { BalooThambi2_500Medium } from "@expo-google-fonts/baloo-thambi-2/500Medium";
import { BalooThambi2_700Bold } from "@expo-google-fonts/baloo-thambi-2/700Bold";
import type { Language } from "@inko/shared";

export interface AppFont {
  regular: string;
  bold: string;
  files: Record<string, number>;
  /**
   * Moves text down by this share of its size. Some fonts keep a lot of space
   * below for stacked letters, so their text would sit too high in a button.
   */
  shift: number;
}

const font = (regular: string, bold: string, files: Record<string, number>, shift = 0): AppFont => ({ regular, bold, files, shift });

const baloo2 = font("Baloo2_500Medium", "Baloo2_700Bold", { Baloo2_500Medium, Baloo2_700Bold });

/**
 * One Baloo font per script. They share one look, and each has Latin letters
 * too, so exercise names match. Only the chosen language's font is loaded.
 */
export const FONTS: Record<Language, AppFont> = {
  en: baloo2,
  hi: baloo2,
  mr: baloo2,
  bn: font("BalooDa2_500Medium", "BalooDa2_700Bold", { BalooDa2_500Medium, BalooDa2_700Bold }),
  gu: font("BalooBhai2_500Medium", "BalooBhai2_700Bold", { BalooBhai2_500Medium, BalooBhai2_700Bold }),
  pa: font("BalooPaaji2_500Medium", "BalooPaaji2_700Bold", { BalooPaaji2_500Medium, BalooPaaji2_700Bold }),
  ta: font("BalooThambi2_500Medium", "BalooThambi2_700Bold", { BalooThambi2_500Medium, BalooThambi2_700Bold }),
  te: font("BalooTammudu2_500Medium", "BalooTammudu2_700Bold", { BalooTammudu2_500Medium, BalooTammudu2_700Bold }, 0.2),
  kn: font("BalooTamma2_500Medium", "BalooTamma2_700Bold", { BalooTamma2_500Medium, BalooTamma2_700Bold }, 0.07),
  ml: font("BalooChettan2_500Medium", "BalooChettan2_700Bold", { BalooChettan2_500Medium, BalooChettan2_700Bold }),
  or: font("BalooBhaina2_500Medium", "BalooBhaina2_700Bold", { BalooBhaina2_500Medium, BalooBhaina2_700Bold }, 0.1),
};
