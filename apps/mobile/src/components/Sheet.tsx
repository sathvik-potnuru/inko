import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLanguage } from "../language";
import { MAX_WIDTH, themed } from "../theme";
import { Heading, Txt } from "./ui";

/** A panel that slides up from the bottom. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const styles = useStyles();
  const { t } = useLanguage();
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fill}>
        <Pressable aria-label={t("close")} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: bottom + 20 }]}>
          <View style={styles.top}>
            <View style={{ flex: 1 }}><Heading>{title}</Heading></View>
            <Pressable role="button" onPress={onClose} style={styles.close}><Txt bold>{t("cancel")}</Txt></Pressable>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const useStyles = themed((colors) => ({
  fill: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.65)" },
  sheet: { width: "100%", maxWidth: MAX_WIDTH, maxHeight: "88%", alignSelf: "center", padding: 20, gap: 14, borderWidth: 1.5, borderBottomWidth: 0, borderColor: colors.line, backgroundColor: colors.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  top: { flexDirection: "row", alignItems: "center" },
  close: { minHeight: 44, paddingLeft: 16, justifyContent: "center" },
}));
