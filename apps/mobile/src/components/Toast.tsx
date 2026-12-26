import { undoLast } from "@inko/shared";
import { useEffect } from "react";
import { Pressable, View } from "react-native";
import { useLanguage } from "../language";
import { useStore } from "../store";
import { MAX_WIDTH, themed, useColors } from "../theme";
import { Txt } from "./ui";

/** Says what just happened, with a way back. */
export function Toast() {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useLanguage();
  const { message, dismissMessage, change } = useStore();
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(dismissMessage, 6000);
    return () => clearTimeout(timer);
  }, [message, dismissMessage]);
  if (!message) return null;
  return (
    <View style={styles.toast} role="status" aria-live="polite">
      <Txt style={{ flex: 1 }}>{message.text}</Txt>
      {message.canUndo ? (
        <Pressable role="button" style={styles.undo} onPress={() => change(undoLast, t("undone"), false)}>
          <Txt bold style={{ color: colors.accentText }}>{t("undo")}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = themed((colors) => ({
  toast: { width: "100%", maxWidth: MAX_WIDTH - 40, alignSelf: "center", minHeight: 48, flexDirection: "row", alignItems: "center", paddingLeft: 16, paddingVertical: 6, borderRadius: 14, backgroundColor: colors.raised },
  undo: { minHeight: 48, paddingHorizontal: 16, justifyContent: "center" },
}));
