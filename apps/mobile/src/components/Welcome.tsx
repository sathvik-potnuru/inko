import { applyActions } from "@inko/shared";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { useLanguage } from "../language";
import { useStore } from "../store";
import { themed, useColors } from "../theme";
import { LanguagePicker } from "./LanguagePicker";
import { Mascot } from "./Mascot";
import { Button, DayPicker, Heading, Page, Txt } from "./ui";

export function Welcome() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useLanguage();
  const { change } = useStore();
  const [name, setName] = useState("");
  const [days, setDays] = useState(4);
  const start = () =>
    change((s, c) => {
      const { state } = applyActions(s, [{ type: "set_goal", kind: "week_days", exercise_id: null, target: days }], c);
      // Setup isn't a workout change, so Undo shouldn't reach it.
      return { ...state, name: name.trim(), history: [] };
    });
  return (
    <Page noTabs footer={<Button label={t("start")} onPress={start} disabled={!name.trim()} />}>
      <LanguagePicker />
      <View style={{ alignItems: "center", paddingTop: 8 }}><Mascot size={132} /></View>
      <Heading large>{t("hello")}</Heading>
      <Txt>{t("pitch")}</Txt>
      <Txt bold>{t("ask_name")}</Txt>
      <TextInput
        aria-label={t("your_name")}
        placeholder={t("your_name")}
        placeholderTextColor={colors.muted}
        value={name}
        onChangeText={setName}
        maxLength={40}
        autoComplete="given-name"
        style={styles.input}
      />
      <Txt bold>{t("ask_days")}</Txt>
      <DayPicker value={days} onChange={setDays} />
      <Txt muted>{t("privacy")}</Txt>
    </Page>
  );
}

const useStyles = themed((colors, fonts) => ({
  input: { height: 54, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 18, color: colors.text },
}));
