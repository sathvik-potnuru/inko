/** Your friend code, adding someone with theirs, requests, and the people you're friends with. */
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { FriendRequests, useTask } from "../components/FriendParts";
import { Avatar, Problem } from "../components/SpaceParts";
import { Text, TextInput } from "../components/Text";
import { Button, IconButton, Screen } from "../components/ui";
import { Cell, Grid, Section } from "../components/web/Grid";
import { useDemo } from "../lib/demoMode";
import { askFriend, loadFriends, removeFriend, sendCode, useFriends } from "../lib/friends";
import { confirm, notify } from "../lib/platform";
import { cleanCode, showCode, SpaceProblem, spacesAvailable } from "../lib/spaces";
import { colors, font, radius, space, themedStyles } from "../theme";

export default function FriendsPage() {
  const router = useRouter();
  const demo = useDemo((st) => st.on);
  const { data, problem, missing } = useFriends();
  const { busy, run } = useTask();
  const [code, setCode] = useState("");
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState(false);
  useFocusEffect(useCallback(() => void loadFriends(), []));

  const header = (
    <View style={s.top}>
      <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/community"))} size={24} color={colors.text} />
      <Text style={font.title} accessibilityRole="header">
        Friends
      </Text>
    </View>
  );
  if (!data) {
    return (
      <Screen header={header}>
        {demo ? (
          <Problem text="Friends are for real people, so they aren't part of the demo." />
        ) : !spacesAvailable || missing ? (
          <Problem text="Friends aren't set up yet." />
        ) : problem ? (
          <Problem text={problem} onRetry={() => void loadFriends()} />
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </Screen>
    );
  }

  const add = () =>
    run(async () => {
      setNote(null);
      try {
        const result = await askFriend(code);
        setNote({ ok: true, text: result === "friends" ? "You're friends now." : "Request sent. You're friends when they accept." });
        setCode("");
      } catch (e) {
        setNote({ ok: false, text: e instanceof SpaceProblem ? e.message : "Something went wrong. Try again." });
      }
    });
  const send = async () => {
    const result = await sendCode(data.code);
    if (result === "copied") setCopied(true);
    if (result === "failed") notify("Send them this code", showCode(data.code));
  };

  return (
    <Screen header={header}>
      <Grid>
        <Cell wide={7} medium={12}>
          <FriendRequests />
          <Section title={`Your friends (${data.friends.length})`} fill={false}>
            {data.friends.length === 0 ? <Text style={font.small}>Nobody yet. Send someone your code, or enter theirs.</Text> : null}
            {data.friends.map((f) => {
              const name = f.name || "Someone";
              return (
                <View key={f.id} style={s.row}>
                  <Avatar id={f.id} name={name} size={36} />
                  <Text style={s.name} numberOfLines={1}>
                    {name}
                  </Text>
                  <IconButton
                    name="close"
                    label={`Remove ${name}`}
                    onPress={() => !busy && confirm(`Remove ${name}?`, "You're no longer friends. Spaces you share stay as they are.", "Remove", () => void run(() => removeFriend(f.id)))}
                  />
                </View>
              );
            })}
          </Section>
          {data.outgoing.length ? (
            <Section title="Waiting for an answer" fill={false}>
              {data.outgoing.map((f) => {
                const name = f.name || "Someone";
                return (
                  <View key={f.id} style={s.row}>
                    <Avatar id={f.id} name={name} size={36} />
                    <Text style={s.name} numberOfLines={1}>
                      {name}
                    </Text>
                    <Button small variant="ghost" label="Take back" accessibilityLabel={`Take back the request to ${name}`} disabled={busy} onPress={() => void run(() => removeFriend(f.id))} />
                  </View>
                );
              })}
            </Section>
          ) : null}
        </Cell>
        <Cell wide={5} medium={12}>
          <Section title="Add a friend" fill={false} style={{ gap: space.md }}>
            <TextInput
              value={showCode(code)}
              onChangeText={(t) => {
                setCode(cleanCode(t));
                setNote(null);
              }}
              onSubmitEditing={() => code.length === 12 && void add()}
              accessibilityLabel="Their friend code"
              placeholder="Their code"
              placeholderTextColor={colors.textFaint}
              autoCapitalize="characters"
              autoCorrect={false}
              style={s.input}
            />
            <Button variant="primary" label="Send request" disabled={busy || code.length !== 12} onPress={() => void add()} />
            {note ? note.ok ? <Text style={font.body} accessibilityLiveRegion="polite">{note.text}</Text> : <Problem text={note.text} /> : null}
          </Section>
          <Section title="Your code" fill={false} style={{ gap: space.md }}>
            <Text style={s.code} selectable>
              {showCode(data.code)}
            </Text>
            <Button icon="person-add-outline" label={copied ? "Message copied" : "Send my code"} onPress={() => void send()} />
            <Text style={font.small}>Friends see only your name. They see your workouts only in a space you both joined.</Text>
          </Section>
        </Cell>
      </Grid>
    </Screen>
  );
}

const s = themedStyles(() => ({
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.lg },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56 },
  name: { ...font.body, flex: 1, fontWeight: "700" },
  input: { backgroundColor: colors.card, color: colors.text, borderRadius: radius.md, paddingHorizontal: space.lg, minHeight: 54, fontSize: 18, letterSpacing: 1.5, fontWeight: "700" },
  code: { color: colors.text, fontSize: 22, fontWeight: "800", letterSpacing: 1.5, textAlign: "center", paddingVertical: space.md, borderRadius: radius.md, backgroundColor: colors.cardRaised },
}));
