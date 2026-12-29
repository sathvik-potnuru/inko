/**
 * Asked before anything is posted: Community (everyone in the person's spaces), close
 * friends or family. The last two open to show each person, with "Post to all" on top.
 */
import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { ActivityIndicator, Keyboard, Pressable, View } from "react-native";
import { audienceName, countPeople, hasAll, hasPerson, peopleIn, spacesOf, stillThere, toggleAll, togglePerson, type Audience } from "../lib/audience";
import { initials } from "../lib/community";
import { useDemo } from "../lib/demoMode";
import { postsCanChoose } from "../lib/posts";
import { KIND, loadSpaces, spacesAvailable, useSpaces, type Space, type SpaceKind } from "../lib/spaces";
import { supabase } from "../lib/supabase";
import { colors, font, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Button, Icon } from "./ui";

export function AskAudience({ busy, onPost, onCancel }: { busy: boolean; onPost: (to: Audience) => void; onCancel: () => void }) {
  const demo = useDemo((st) => st.on);
  const online = spacesAvailable && !demo;
  const { list, problem } = useSpaces();
  const [picked, setPicked] = useState<Audience>(null);
  const [open, setOpen] = useState<SpaceKind | null>(null);
  /** Null until Supabase answered. */
  const [choice, setChoice] = useState<boolean | null>(null);
  // The keyboard is still open from writing the caption, and would cover the buttons.
  useEffect(() => Keyboard.dismiss(), []);
  useEffect(() => {
    if (!online) return;
    void loadSpaces();
    let old = false;
    void postsCanChoose(supabase!).then((can) => !old && setChoice(can));
    return () => {
      old = true;
    };
  }, [online]);

  const spaces = online ? (list ?? []) : [];
  const to = stillThere(picked, spaces);
  const loading = online && !problem && (!list || choice === null);
  const everyone = peopleIn(spacesOf(spaces)).length;
  return (
    <View style={s.panel}>
      <Text style={font.heading}>Who should see this?</Text>
      <View style={s.group}>
        <Line
          icon={<Icon name="earth-outline" size={20} color={to ? colors.textMuted : colors.accent} />}
          title="Community"
          hint={demo ? "Nobody sees posts made in the demo" : online ? `Post to all: ${list ? countPeople(everyone).toLowerCase() : "everyone"} in your spaces` : "Posts stay on this device for now"}
          on={!to}
          onPress={() => setPicked(null)}
        />
      </View>
      {(["friends", "family"] as const).map((kind) => (
        <Group key={kind} kind={kind} spaces={spaces} to={to} open={open === kind} onOpen={() => setOpen(open === kind ? null : kind)} onPick={setPicked} online={online} known={list !== null} can={choice !== false} />
      ))}
      {loading ? <ActivityIndicator color={colors.accent} /> : null}
      {problem && online ? <Text style={font.small}>{problem}</Text> : null}
      <Text style={font.small} accessibilityLiveRegion="polite">
        {to ? `For ${audienceName(to, spaces)}. Others in your spaces still see the workout, without these photos and words.` : online ? "For everyone in your spaces. Nobody outside them sees it." : ""}
      </Text>
      <View style={s.buttons}>
        <Button style={{ flex: 1 }} label="Cancel" variant="ghost" disabled={busy} onPress={onCancel} />
        <Button style={{ flex: 1 }} label={busy ? "Posting…" : "Post"} icon="send-outline" variant="primary" disabled={busy || loading} onPress={() => onPost(to)} />
      </View>
    </View>
  );
}

interface GroupProps {
  kind: SpaceKind;
  spaces: readonly Space[];
  to: Audience;
  open: boolean;
  onOpen: () => void;
  onPick: (to: Audience) => void;
  online: boolean;
  /** False until the spaces were loaded, so nobody is told they have none. */
  known: boolean;
  /** False while the project's database can't keep a post to some people. */
  can: boolean;
}

function Group({ kind, spaces, to, open, onOpen, onPick, online, known, can }: GroupProps) {
  const router = useRouter();
  const mine = spaces.filter((x) => x.kind === kind);
  const group = spacesOf(spaces, kind);
  const people = peopleIn(group);
  const count = people.filter((p) => hasPerson(to, p.id, spaces)).length;
  const all = hasAll(to, group);
  const some = all || count > 0;
  const hint = some ? (all ? "All of them" : `${count} of ${people.length} picked`) : online && !known ? "Needs the internet" : mine.length === 0 ? "No space yet" : group.length === 0 ? "You don't share your workouts here" : countPeople(people.length);
  return (
    <View style={[s.group, some && { borderColor: colors.accent }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${KIND[kind].label}. ${hint}`} aria-expanded={open} accessibilityState={{ expanded: open }} onPress={onOpen} style={({ pressed }) => [s.line, pressed && { opacity: 0.75 }]}>
        <Icon name={KIND[kind].icon} size={20} color={some ? colors.accent : colors.textMuted} />
        <View style={{ flex: 1 }}>
          <Text style={s.title}>{KIND[kind].label}</Text>
          <Text style={font.small}>{hint}</Text>
        </View>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={20} color={colors.textMuted} />
      </Pressable>
      {!open ? null : !online ? (
        <Text style={[font.small, s.note]}>{spacesAvailable ? "The demo has no real people to pick." : "The people in your spaces show here once Inko's online account is set up."}</Text>
      ) : !known ? (
        <Text style={[font.small, s.note]}>Your people show here when you're online. Community works now, and posts once you are.</Text>
      ) : !can ? (
        <Text style={[font.small, s.note]}>Picking people isn't set up online yet. Community works.</Text>
      ) : people.length === 0 ? (
        <View style={s.note}>
          <Button
            small
            icon={mine.length ? "person-add-outline" : "add"}
            label={mine.length === 0 ? `Make a ${kind === "family" ? "family" : "friends"} space` : group.length === 0 ? "Open the space to share" : "Invite someone"}
            onPress={() => router.push(mine[0] ? `/space/${mine[0].id}` : `/space/new?kind=${kind}`)}
          />
        </View>
      ) : (
        <View style={s.people}>
          <Line icon={<Icon name="checkmark-done" size={20} color={all ? colors.accent : colors.textMuted} />} title="Post to all" hint={countPeople(people.length)} on={all} onPress={() => onPick(toggleAll(to, group))} />
          {/* With two spaces of a kind, each can also be picked whole. */}
          {group.length > 1
            ? group.map((x) => <Line key={x.id} icon={<Icon name={KIND[kind].icon} size={18} color={colors.textMuted} />} title={`All of ${x.name}`} hint={countPeople(x.members.length - 1)} on={hasAll(to, [x])} onPress={() => onPick(toggleAll(to, [x]))} />)
            : null}
          {people.map((p) => (
            <Line
              key={p.id}
              icon={
                <View style={s.avatar}>
                  <Text style={s.initials}>{initials(p.name)}</Text>
                </View>
              }
              title={p.name}
              hint={p.where}
              on={hasPerson(to, p.id, spaces)}
              onPress={() => onPick(togglePerson(to, p.id, spaces))}
            />
          ))}
        </View>
      )}
    </View>
  );
}

function Line({ icon, title, hint, on, onPress }: { icon: ReactNode; title: string; hint: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={`${title}. ${hint}`} aria-checked={on} accessibilityState={{ checked: on }} onPress={onPress} style={({ pressed }) => [s.line, pressed && { opacity: 0.75 }]}>
      <View style={s.icon}>{icon}</View>
      <View style={{ flex: 1 }}>
        <Text style={s.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={font.small} numberOfLines={2}>
          {hint}
        </Text>
      </View>
      <Icon name={on ? "checkmark-circle" : "ellipse-outline"} size={22} color={on ? colors.accent : colors.textFaint} />
    </Pressable>
  );
}

const s = themedStyles(() => ({
  panel: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.accent },
  group: { borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  line: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm, paddingHorizontal: space.md },
  icon: { minWidth: 20, alignItems: "center" },
  title: { color: colors.text, fontSize: 15, fontWeight: "700" },
  people: { borderTopWidth: 1, borderTopColor: colors.border },
  note: { padding: space.md, paddingTop: 0 },
  avatar: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.accentSoft },
  initials: { color: colors.accent, fontSize: 12, fontWeight: "800" },
  buttons: { flexDirection: "row", gap: space.sm },
}));
