import { applyActions } from "@inko/shared";
import { useState } from "react";
import { TextInput, View } from "react-native";
import { useStore } from "../store";
import { fonts, themed, useColors } from "../theme";
import { Mascot } from "./Mascot";
import { Button, DayPicker, Heading, Page, Txt } from "./ui";

export function Welcome() {
  const styles = useStyles();
  const colors = useColors();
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
    <Page noTabs footer={<Button label="Start" onPress={start} disabled={!name.trim()} />}>
      <View style={{ alignItems: "center", paddingTop: 24 }}><Mascot size={132} /></View>
      <Heading large>Namaste! Main Inko.</Heading>
      <Txt>I keep count of your sets, so you can keep lifting.</Txt>
      <Txt bold>What should I call you?</Txt>
      <TextInput
        aria-label="Your name"
        placeholder="Your name"
        placeholderTextColor={colors.muted}
        value={name}
        onChangeText={setName}
        maxLength={40}
        autoComplete="given-name"
        style={styles.input}
      />
      <Txt bold>How many days a week will you train?</Txt>
      <DayPicker value={days} onChange={setDays} />
      <Txt muted>Your log stays on this device. There's no sign-up.</Txt>
    </Page>
  );
}

const useStyles = themed((colors) => ({
  input: { height: 54, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 18, color: colors.text },
}));
