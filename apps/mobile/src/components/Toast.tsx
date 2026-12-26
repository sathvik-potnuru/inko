import { undoLast } from "@inko/shared";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useStore } from "../store";
import { colors, MAX_WIDTH } from "../theme";
import { Txt } from "./ui";

/** Says what just happened, with a way back. */
export function Toast() {
  const { message, dismissMessage, change } = useStore();
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(dismissMessage, 6000);
    return () => clearTimeout(timer);
  }, [message, dismissMessage]);
  if (!message) return null;
  return (
    <View style={styles.toast} role="status" aria-live="polite">
      <Txt style={{ color: "#FFFFFF", flex: 1 }}>{message.text}</Txt>
      {message.canUndo ? (
        <Pressable role="button" style={styles.undo} onPress={() => change(undoLast, "Undone.", false)}>
          <Txt bold style={{ color: colors.yellow }}>Undo</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  toast: { width: "100%", maxWidth: MAX_WIDTH - 40, alignSelf: "center", minHeight: 48, flexDirection: "row", alignItems: "center", paddingLeft: 16, borderRadius: 14, backgroundColor: colors.ink },
  undo: { minHeight: 48, paddingHorizontal: 16, justifyContent: "center" },
});
