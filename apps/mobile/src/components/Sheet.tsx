import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, MAX_WIDTH } from "../theme";
import { Heading, Txt } from "./ui";

/** A panel that slides up from the bottom. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fill}>
        <Pressable aria-label="Close" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: bottom + 20 }]}>
          <View style={styles.top}>
            <View style={{ flex: 1 }}><Heading>{title}</Heading></View>
            <Pressable role="button" onPress={onClose} style={styles.close}><Txt bold>Cancel</Txt></Pressable>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(27,40,80,0.45)" },
  sheet: { width: "100%", maxWidth: MAX_WIDTH, maxHeight: "88%", alignSelf: "center", padding: 20, gap: 14, backgroundColor: colors.paper, borderTopLeftRadius: 26, borderTopRightRadius: 26 },
  top: { flexDirection: "row", alignItems: "center" },
  close: { minHeight: 44, paddingLeft: 16, justifyContent: "center" },
});
