/** One space: who is in it, how to invite someone, and its workouts. */
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Avatar, Board, FeedEnd, MemberWorkout, Problem, ShareSwitch, useBoard, useSpaceFeed } from "../../components/SpaceParts";
import { Text } from "../../components/Text";
import { Button, IconButton, Screen } from "../../components/ui";
import { Cell, Grid, Section } from "../../components/web/Grid";
import { inviteFriend, loadFriends, useFriends } from "../../lib/friends";
import { confirm, notify } from "../../lib/platform";
import { KIND, leaveSpace, loadSpaces, removeMember, renewInvite, sendInvite, setSharing, showCode, SpaceProblem, spacesAvailable, useSpaces } from "../../lib/spaces";
import { useStore } from "../../store";
import { colors, font, radius, space, themedStyles } from "../../theme";

export default function SpacePage() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { list, problem } = useSpaces();
  const guest = useStore((st) => !st.accountEmail);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const friends = useFriends((st) => st.data);
  useFocusEffect(
    useCallback(() => {
      void loadSpaces();
      void loadFriends();
    }, []),
  );
  const it = list?.find((x) => x.id === id);
  const feed = useSpaceFeed(id, !!it);
  const board = useBoard(id, !!it);
  const reload = () => {
    feed.reload();
    board.reload();
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace("/community"));
  const run = async (task: () => Promise<unknown>, then?: () => void) => {
    setBusy(true);
    try {
      await task();
      then?.();
    } catch (e) {
      notify("That didn't work", e instanceof SpaceProblem ? e.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  };
  const header = (
    <View style={s.top}>
      <IconButton name="chevron-back" label="Back" onPress={back} size={24} color={colors.text} />
      <View style={{ flex: 1 }}>
        <Text style={font.title} numberOfLines={1} accessibilityRole="header">
          {it?.name ?? "Space"}
        </Text>
        {it ? <Text style={font.small}>{KIND[it.kind].label}</Text> : null}
      </View>
    </View>
  );

  if (!it) {
    return (
      <Screen header={header}>
        {!spacesAvailable ? (
          <Problem text="Spaces need Inko's online account, which isn't set up yet." />
        ) : problem ? (
          <Problem text={problem} onRetry={() => void loadSpaces()} />
        ) : list ? (
          <Problem text="You're not in this space any more." />
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </Screen>
    );
  }

  const addable = friends?.friends.filter((f) => !it.members.some((m) => m.id === f.id)) ?? [];
  const alone = it.members.length === 1;
  const invite = async () => {
    const result = await sendInvite(it);
    if (result === "copied") setCopied(true);
    if (result === "failed") notify("Send them this code", showCode(it.invite_code));
  };

  return (
    <Screen header={header}>
      <Grid>
        <Cell wide={7} medium={12}>
          {it.members.length > 1 && board.rows?.length ? (
            <Section title="This week" fill={false} style={{ gap: space.xs }}>
              <Board rows={board.rows} />
              <Text style={font.small}>Days trained against each person's own goal. It starts again on Monday, and counts only workouts shared here.</Text>
            </Section>
          ) : null}
          <Section title="Workouts" bare fill={false}>
            {feed.items?.map((w) => <MemberWorkout key={w.workout_id} workout={w} />)}
            {feed.items?.length === 0 && !feed.problem ? (
              <Text style={font.small}>{alone ? "Invite someone. Workouts you each finish from now on show up here." : "Nothing yet. The next workout someone here finishes shows up."}</Text>
            ) : null}
            <FeedEnd feed={feed} />
          </Section>
        </Cell>
        <Cell wide={5} medium={12}>
          <Section title="Invite" fill={false} style={{ gap: space.md }}>
            {addable.map((f) => {
              const name = f.name || "Someone";
              const asked = f.invited.includes(it.id);
              return (
                <View key={f.id} style={s.member}>
                  <Avatar id={f.id} name={name} size={36} />
                  <Text style={[font.body, { flex: 1, fontWeight: "700" }]} numberOfLines={1}>
                    {name}
                  </Text>
                  <Button small label={asked ? "Invited" : "Invite"} accessibilityLabel={asked ? `${name} is invited` : `Invite ${name}`} disabled={busy || asked} onPress={() => void run(() => inviteFriend(it.id, f.id))} />
                </View>
              );
            })}
            {friends ? <Button small variant="ghost" icon="person-add-outline" label="Add a friend" onPress={() => router.push("/friends")} /> : null}
            <Text style={s.code} selectable>
              {showCode(it.invite_code)}
            </Text>
            <Button variant={alone ? "primary" : "secondary"} icon="person-add-outline" label={copied ? "Invite copied" : "Send invite"} onPress={() => void invite()} />
            <Text style={font.small}>Anyone with this code can join, so send it only to people you trust.</Text>
            {it.mine ? (
              <Button
                small
                variant="ghost"
                label="Make a new code"
                disabled={busy}
                onPress={() => confirm("Make a new code?", "The old code stops working. People already here stay.", "New code", () => void run(() => renewInvite(it.id), () => setCopied(false)), { tone: "primary" })}
              />
            ) : null}
          </Section>
          <Section title={`Members (${it.members.length})`} fill={false}>
            {it.members.map((m) => (
              <View key={m.id} style={s.member}>
                <Avatar id={m.id} name={m.name || "Someone"} size={36} />
                <View style={{ flex: 1 }}>
                  <Text style={[font.body, { fontWeight: "700" }]} numberOfLines={1}>
                    {m.name || "Someone"}
                    {m.me ? " (you)" : ""}
                  </Text>
                  <Text style={font.small}>{[m.owner ? "Runs this space" : "", m.sharing ? "Shares workouts" : "Not sharing"].filter(Boolean).join(" · ")}</Text>
                </View>
                {it.mine && !m.me ? (
                  <IconButton
                    name="close"
                    label={`Remove ${m.name || "this person"}`}
                    onPress={() =>
                      !busy && confirm(`Remove ${m.name || "this person"}?`, "You stop seeing each other's workouts here. The invite code changes, so they can't use the old one.", "Remove", () => void run(() => removeMember(it.id, m.id), reload))
                    }
                  />
                ) : null}
              </View>
            ))}
          </Section>
          <Section title="Sharing" fill={false} style={{ gap: space.md }}>
            <ShareSwitch on={it.sharing} disabled={busy} onChange={(on) => void run(() => setSharing(it.id, on), reload)} />
            {guest ? <Text style={font.small}>You're a guest. Create an account in Me to keep your place here if you change phones.</Text> : null}
          </Section>
          <Button
            variant="danger"
            label="Leave space"
            disabled={busy}
            style={{ marginTop: space.lg }}
            onPress={() =>
              confirm(`Leave ${it.name}?`, alone ? "You're the only one here, so the space is deleted. Your workouts stay." : "You stop seeing each other's workouts here. Your own workouts stay.", "Leave", () => void run(() => leaveSpace(it.id), back))
            }
          />
        </Cell>
      </Grid>
    </Screen>
  );
}

const s = themedStyles(() => ({
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.lg },
  code: { color: colors.text, fontSize: 22, fontWeight: "800", letterSpacing: 1.5, textAlign: "center", paddingVertical: space.md, borderRadius: radius.md, backgroundColor: colors.cardRaised },
  member: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56 },
}));
