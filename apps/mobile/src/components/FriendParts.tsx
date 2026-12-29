/** Requests to answer, on Community and on the Friends page. */
import { useState } from "react";
import { View } from "react-native";
import { answerFriend, answerInvite, useFriends } from "../lib/friends";
import { notify } from "../lib/platform";
import { KIND, SpaceProblem } from "../lib/spaces";
import { colors, font, space, themedStyles } from "../theme";
import { Avatar, ShareSwitch } from "./SpaceParts";
import { Text } from "./Text";
import { Button, Icon } from "./ui";

/** Runs one change at a time and says in plain words if it failed. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const run = async (task: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await task();
    } catch (e) {
      notify("That didn't work", e instanceof SpaceProblem ? e.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  };
  return { busy, run };
}

export function FriendRequests() {
  const data = useFriends((st) => st.data);
  const { busy, run } = useTask();
  const [share, setShare] = useState(true);
  if (!data || data.incoming.length + data.invites.length === 0) return null;
  return (
    <View style={s.list}>
      {data.incoming.map((f) => {
        const name = f.name || "Someone";
        return (
          <View key={f.id} style={s.row}>
            <Avatar id={f.id} name={name} size={36} />
            <Text style={s.text}>{`${name} wants to be friends`}</Text>
            <Button small variant="ghost" label="No" accessibilityLabel={`Say no to ${name}`} disabled={busy} onPress={() => void run(() => answerFriend(f.id, false))} />
            <Button small variant="primary" label="Accept" accessibilityLabel={`Accept ${name}`} disabled={busy} onPress={() => void run(() => answerFriend(f.id, true))} />
          </View>
        );
      })}
      {data.invites.map((i) => (
        <View key={i.space_id} style={s.row}>
          <Icon name={KIND[i.kind].icon} size={22} color={colors.accent} />
          <Text style={s.text}>{`${i.from || "Someone"} invited you to ${i.space}`}</Text>
          <Button small variant="ghost" label="No" accessibilityLabel={`Say no to ${i.space}`} disabled={busy} onPress={() => void run(() => answerInvite(i.space_id, false, false))} />
          <Button small variant="primary" label="Join" accessibilityLabel={`Join ${i.space}`} disabled={busy} onPress={() => void run(() => answerInvite(i.space_id, true, share))} />
        </View>
      ))}
      {data.invites.length ? <ShareSwitch on={share} onChange={setShare} /> : null}
    </View>
  );
}

const s = themedStyles(() => ({
  list: { marginBottom: space.xl, gap: space.sm },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 52 },
  text: { ...font.body, flex: 1, fontWeight: "600" },
}));
