import { isBeta, LANGUAGES } from "@inko/shared";
import { useState } from "react";
import { FlatList, Platform, Pressable, View } from "react-native";
import { FONTS } from "../fonts";
import { useLanguage } from "../language";
import { themed } from "../theme";
import { Sheet } from "./Sheet";
import { Txt } from "./ui";

/** Shows the current language. Tap it to see them all. */
export function LanguagePicker() {
  const styles = useStyles();
  const { t, language, choose } = useLanguage();
  const [open, setOpen] = useState(false);
  const current = LANGUAGES.find((l) => l.code === language);
  return (
    <View style={{ gap: 8 }}>
      <Pressable role="button" aria-label={`${t("language")}: ${current?.english}`} onPress={() => setOpen(true)} style={styles.current}>
        <Txt bold style={{ flex: 1 }}>{current?.name}</Txt>
        {isBeta(language) ? <Beta /> : null}
        <Txt muted>▾</Txt>
      </Pressable>
      {isBeta(language) ? <Txt muted>{t("beta_note")}</Txt> : null}
      {open ? (
        <Sheet title={t("language")} onClose={() => setOpen(false)}>
          <FlatList
            data={LANGUAGES}
            keyExtractor={(l) => l.code}
            style={{ flexShrink: 1 }}
            renderItem={({ item }) => (
              <Pressable
                role="button"
                aria-label={item.english}
                aria-selected={item.code === language}
                onPress={() => {
                  choose(item.code);
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}
              >
                <View style={{ flex: 1 }}>
                  {/* Other scripts' fonts may not be loaded, so use the phone's. */}
                  <Txt style={[styles.name, FONTS[item.code] !== FONTS[language] && styles.system]}>{item.name}</Txt>
                  <Txt muted>{item.english}</Txt>
                </View>
                {isBeta(item.code) ? <Beta /> : null}
                <Txt bold style={{ width: 20 }}>{item.code === language ? "✓" : ""}</Txt>
              </Pressable>
            )}
          />
        </Sheet>
      ) : null}
    </View>
  );
}

function Beta() {
  const styles = useStyles();
  const { t } = useLanguage();
  return <View style={styles.beta}><Txt bold style={styles.betaText}>{t("beta")}</Txt></View>;
}

const useStyles = themed((colors) => ({
  current: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  item: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderColor: colors.line },
  name: { fontSize: 18, lineHeight: 28 },
  system: { fontFamily: Platform.select({ web: "system-ui", ios: "System", default: "sans-serif" }) },
  beta: { backgroundColor: colors.raised, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  betaText: { fontSize: 13, lineHeight: 20, color: colors.accentText },
}));
