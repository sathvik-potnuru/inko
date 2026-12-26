import { toAsciiDigits } from "@inko/shared";
import { Pressable, TextInput, View } from "react-native";
import { useLanguage } from "../language";
import { themed, useColors } from "../theme";
import { Txt } from "./ui";

/** Text, not a number, so "62." can be typed on the way to "62.5". */
export type NumberText = string;

export const toText = (n: number | null): NumberText => (n === null ? "" : String(n));

/** null means it was left empty. NaN means it isn't a usable number. */
export function toNumber(text: NumberText): number | null {
  const clean = toAsciiDigits(text).trim().replace(",", ".");
  if (clean === "") return null;
  return /^\d*\.?\d+$|^\d+\.$/.test(clean) ? Number(clean) : Number.NaN;
}

export function Stepper({ label, unit, value, onChange, step, min, max, decimal }: {
  label: string; unit?: string; value: NumberText; onChange: (value: NumberText) => void;
  step: number; min: number; max: number; decimal?: boolean;
}) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useLanguage();
  const move = (by: number) => {
    const n = toNumber(value);
    const next = n === null || Number.isNaN(n) ? Math.max(min, by > 0 ? step : min) : n + by;
    onChange(String(Math.min(max, Math.max(min, Math.round(next * 100) / 100))));
  };
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Txt bold>{label}</Txt>
        {unit ? <Txt muted style={{ fontSize: 14, lineHeight: 18 }}>{unit}</Txt> : null}
      </View>
      <Pressable role="button" aria-label={t("less", { label })} style={styles.button} onPress={() => move(-step)}>
        <Txt bold style={styles.sign}>−</Txt>
      </Pressable>
      <TextInput
        aria-label={label}
        value={value}
        onChangeText={onChange}
        placeholder="–"
        placeholderTextColor={colors.muted}
        inputMode={decimal ? "decimal" : "numeric"}
        maxLength={6}
        selectTextOnFocus
        style={styles.input}
      />
      <Pressable role="button" aria-label={t("more", { label })} style={styles.button} onPress={() => move(step)}>
        <Txt bold style={styles.sign}>+</Txt>
      </Pressable>
    </View>
  );
}

const useStyles = themed((colors, fonts) => ({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  button: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.raised, alignItems: "center", justifyContent: "center" },
  sign: { fontSize: 26, lineHeight: 34 },
  input: { width: 84, height: 52, textAlign: "center", fontFamily: fonts.bold, fontSize: 24, color: colors.text, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, padding: 0, paddingTop: 48 * fonts.shift },
}));
