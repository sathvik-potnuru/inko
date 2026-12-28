/** Choosing Inko's language, over the page. On the sign-in pages and in Me. */
import { useEffect } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { GREETINGS } from "../lib/greetings";
import type { Lang } from "../lib/signInText";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon } from "./ui";

/** @param automatic also offers "Automatic", where Inko answers in the language just spoken */
export function LanguageList({ onClose, automatic = false }: { onClose: () => void; automatic?: boolean }) {
  const chosen = useStore((st) => st.language);
  const picked = chosen ?? (automatic ? null : "en");
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const row = (lang: Lang | null, name: string, label: string, hint: string) => (
    <Pressable
      key={lang ?? "automatic"}
      accessibilityRole="radio"
      accessibilityLabel={label}
      aria-checked={lang === picked}
      onPress={() => {
        useStore.setState({ language: lang });
        onClose();
      }}
      style={({ pressed }) => [s.language, (pressed || lang === picked) && { backgroundColor: colors.cardRaised }]}
    >
      <View style={{ flex: 1 }}>
        <Text style={s.languageName}>{name}</Text>
        {hint ? <Text style={font.small}>{hint}</Text> : null}
      </View>
      {lang === picked ? <Icon name="checkmark" size={20} color={colors.accent} /> : null}
    </Pressable>
  );
  return (
    <View style={s.over}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={onClose} accessibilityLabel="Close languages" />
      <View style={s.list}>
        <Text style={[font.heading, { paddingHorizontal: space.md, paddingVertical: space.sm }]}>Language</Text>
        <ScrollView>
          {automatic ? row(null, "Automatic", "Automatic", "Inko answers in the language you speak") : null}
          {GREETINGS.map((g) => row(g.lang, g.name, g.english, g.lang === "en" ? "" : g.english))}
        </ScrollView>
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  over: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, zIndex: 20, alignItems: "center", justifyContent: "center", padding: space.xl },
  list: {
    width: "100%",
    maxWidth: 360,
    maxHeight: "86%",
    padding: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  language: { flexDirection: "row", alignItems: "center", minHeight: 52, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.sm },
  languageName: { color: colors.text, fontSize: 17, lineHeight: 26, fontWeight: "600" },
}));
