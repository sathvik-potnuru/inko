/**
 * Home's Community view: your spaces and their workouts. The made-up sample feed
 * shows only until the person has a space, so it never sits beside real people.
 */
import { useCallback, useMemo, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { exerciseById } from "../lib/exercises";
import { audienceName } from "../lib/audience";
import { communityFeed, initials, timeAgo, type FeedPost } from "../lib/community";
import { useDemo } from "../lib/demoMode";
import { loadFriends, useFriends } from "../lib/friends";
import { formatDuration, formatVolume } from "../lib/format";
import { KIND, loadSpaces, spacesAvailable, useSpaces, type Space } from "../lib/spaces";
import { useStore } from "../store";
import { colors, muscleColors, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { confirm } from "../lib/platform";
import { workoutDurationSeconds, workoutPRs, workoutSetCount, workoutVolume } from "../lib/stats";
import type { Post as OwnPost } from "../lib/types";
import { FriendRequests } from "./FriendParts";
import { EquipmentBadge } from "./ExerciseDemo";
import { PostPhotos } from "./PostPhotos";
import { FeedEnd, MemberWorkout, Problem, useSpaceFeed } from "./SpaceParts";
import { Button, Icon, IconButton } from "./ui";

type Filter = "all" | "following" | "groups";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "following", label: "Following" },
  { id: "groups", label: "Groups" },
];

export function CommunityFeed() {
  return useDemo((st) => st.on) ? (
    <View>
      <Text style={[s.when, { marginBottom: space.lg }]}>These people are made up. In your own Inko you make spaces for friends and family, and only they see your workouts.</Text>
      <SampleFeed />
    </View>
  ) : (
    <RealFeed />
  );
}

function RealFeed() {
  const { list, problem } = useSpaces();
  const own = useStore((st) => st.posts);
  useFocusEffect(
    useCallback(() => {
      void loadSpaces();
      void loadFriends();
    }, []),
  );
  const mine = list ?? [];
  // Until the list has loaded, we don't know if samples should show.
  const waiting = spacesAvailable && !list;

  return (
    <View>
      {waiting && !problem ? <ActivityIndicator color={colors.accent} style={{ marginVertical: space.xl }} /> : null}
      <FriendRequests />
      {waiting ? null : <Spaces list={mine} />}
      {waiting ? (
        <>
          {problem ? <Problem text={problem} onRetry={() => void loadSpaces()} /> : null}
          {/* These are on the device, so they show without internet too. */}
          {problem ? own.map((p) => <MyPost key={p.id} post={p} />) : null}
        </>
      ) : mine.length > 0 ? <SpacesFeed spaces={mine} /> : <SampleFeed />}
    </View>
  );
}

function Spaces({ list }: { list: Space[] }) {
  const router = useRouter();
  const friends = useFriends((st) => st.data);
  const missing = (["friends", "family"] as const).filter((k) => !list.some((x) => x.kind === k));
  return (
    <View style={{ marginBottom: space.xl }}>
      <View style={s.spacesHead}>
        <Text style={[s.label, { flex: 1, marginBottom: 0 }]}>Your spaces</Text>
        {friends ? <Button small variant="ghost" icon="person-add-outline" label="Friends" onPress={() => router.push("/friends")} /> : null}
        {spacesAvailable ? <Button small variant="ghost" label="Join with a code" onPress={() => router.push("/space/new?join=1")} /> : null}
      </View>
      <View style={s.spaces}>
        {list.map((x) => (
          <SpaceTile key={x.id} icon={KIND[x.kind].icon} title={x.name} hint={x.members.length === 1 ? "Only you. Invite someone" : `${x.members.length} members`} onPress={() => router.push(`/space/${x.id}`)} />
        ))}
        {missing.map((k) => (
          <SpaceTile key={k} add icon={KIND[k].icon} title={KIND[k].label} hint={KIND[k].hint} disabled={!spacesAvailable} onPress={() => router.push(`/space/new?kind=${k}`)} />
        ))}
        {missing.length === 0 ? <SpaceTile add icon="people" title="New space" hint="Friends or family" onPress={() => router.push("/space/new")} /> : null}
      </View>
      {spacesAvailable ? null : (
        <Text style={s.when}>Spaces need Inko's online account (Supabase), which isn't set up yet. Workouts can't reach another phone without it.</Text>
      )}
    </View>
  );
}

function SpaceTile({ icon, title, hint, add, disabled, onPress }: { icon: "people" | "home"; title: string; hint: string; add?: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={add ? `Make a space: ${title}` : `Open ${title}`}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.space, add && s.spaceAdd, disabled && { opacity: 0.5 }, pressed && { opacity: 0.75 }]}
    >
      <View style={s.spaceIcons}>
        <Icon name={icon} size={20} color={colors.accent} />
        {add ? <Icon name="add" size={20} color={colors.textMuted} /> : null}
      </View>
      <Text style={s.groupName} numberOfLines={1}>
        {title}
      </Text>
      <Text style={s.groupMeta} numberOfLines={1}>
        {hint}
      </Text>
    </Pressable>
  );
}

/** Real workouts from every space, with the person's own posts at their place in time. */
function SpacesFeed({ spaces }: { spaces: Space[] }) {
  const own = useStore((st) => st.posts);
  const feed = useSpaceFeed(null, true);
  const posted = new Set(own.map((p) => p.workoutId));
  const oldest = feed.more ? feed.items?.at(-1)?.ended_at : undefined;
  const items = [
    // A post shows the same workout with its photos, so it takes the workout's place.
    ...(feed.items ?? []).filter((w) => !posted.has(w.workout_id)).map((w) => ({ at: Date.parse(w.ended_at), view: <MemberWorkout key={w.workout_id} workout={w} spaces={spaces} /> })),
    ...own.filter((p) => !oldest || Date.parse(p.createdAt) >= Date.parse(oldest)).map((p) => ({ at: Date.parse(p.createdAt), view: <MyPost key={p.id} post={p} shared={!!feed.items?.find((w) => w.workout_id === p.workoutId)?.post} /> })),
  ].sort((a, b) => b.at - a.at);
  return (
    <View>
      {items.map((x) => x.view)}
      {items.length === 0 && feed.items && !feed.problem ? <Text style={s.empty}>Nothing yet. Workouts you and your members finish from now on show up here.</Text> : null}
      <FeedEnd feed={feed} />
    </View>
  );
}

function SampleFeed() {
  const [filter, setFilter] = useState<Filter>("all");
  const posts = useMemo(() => communityFeed(), []);
  const own = useStore((st) => st.posts);
  const shown = posts.filter((p) => filter === "all" || (filter === "groups" ? p.group : !p.group));

  return (
    <View>
      <View style={s.filters}>
        {FILTERS.map((f) => (
          <Pressable
            key={f.id}
            onPress={() => setFilter(f.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: f.id === filter }}
            style={[s.filter, f.id === filter && s.filterOn]}
          >
            <Text style={[s.filterText, f.id === filter && { color: colors.bg }]}>{f.label}</Text>
          </Pressable>
        ))}
      </View>

      {filter === "all" ? own.map((p) => <MyPost key={p.id} post={p} />) : null}
      {shown.map((p) => (
        <Post key={p.id} post={p} />
      ))}
    </View>
  );
}

function Post({ post }: { post: FeedPost }) {
  const unit = useStore((s) => s.profile.unit);
  const [liked, setLiked] = useState(false);

  return (
    <View style={s.post}>
      <View style={s.who}>
        <View style={[s.avatar, { backgroundColor: muscleColors[post.person.tint] + "33" }]}>
          <Text style={[s.avatarText, { color: muscleColors[post.person.tint] }]}>{initials(post.person.name)}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{post.person.name}</Text>
          <Text style={s.when}>
            {timeAgo(post.at)}
            {post.group ? ` · ${post.group.name}` : ""} · Sample
          </Text>
        </View>
      </View>

      <Text style={s.title}>{post.title}</Text>
      {post.note ? <Text style={s.note}>{post.note}</Text> : null}

      <View style={s.stats}>
        <Stat label="Time" value={formatDuration(post.minutes * 60)} />
        <Stat label="Volume" value={formatVolume(post.volumeKg, unit)} />
        <Stat label="Sets" value={String(post.sets)} />
        {post.prs > 0 ? <Stat label="PRs" value={String(post.prs)} accent /> : null}
      </View>

      <View style={s.exercises}>
        {post.exercises.map((e) => {
          const info = exerciseById(e.exerciseId);
          return (
            <View key={e.exerciseId} style={s.exercise}>
              <EquipmentBadge exerciseId={e.exerciseId} size={40} />
              <Text style={s.exName} numberOfLines={1}>
                {e.sets} × {info.name}
              </Text>
              <Text style={s.exBest}>{e.best}</Text>
            </View>
          );
        })}
      </View>

      <View style={s.actions}>
        <Pressable onPress={() => setLiked((x) => !x)} style={s.action} accessibilityRole="button" accessibilityLabel="Like">
          <Icon name={liked ? "heart" : "heart-outline"} size={19} color={liked ? colors.accent : colors.textMuted} />
          <Text style={[s.actionText, liked && { color: colors.accent }]}>{post.likes + (liked ? 1 : 0)}</Text>
        </Pressable>
        <View style={s.action}>
          <Icon name="chatbubble-outline" size={17} color={colors.textMuted} />
          <Text style={s.actionText}>{post.comments}</Text>
        </View>
      </View>
    </View>
  );
}

/** One of the person's own workouts. The numbers come from the workout itself, so they always match it. */
/** @param shared it's in Supabase, so the people in the person's spaces see it */
function MyPost({ post, shared = false }: { post: OwnPost; shared?: boolean }) {
  const spaces = useSpaces((st) => st.list) ?? [];
  const waiting = useStore((s) => spacesAvailable && s.syncQueue.some((o) => o.kind === "post" && o.id === post.workoutId));
  const router = useRouter();
  const unit = useStore((s) => s.profile.unit);
  const name = useStore((s) => s.profile.name);
  const workouts = useStore((s) => s.workouts);
  const workout = workouts.find((w) => w.id === post.workoutId);
  if (!workout) return null;
  const prs = workoutPRs(workout, workouts).length;
  const open = () => router.push(`/history/${workout.id}`);

  return (
    <View style={s.post}>
      <View style={s.who}>
        <View style={[s.avatar, { backgroundColor: colors.accentSoft }]}>
          <Text style={[s.avatarText, { color: colors.accent }]}>{initials(name || "You")}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={s.name}>{name || "You"}</Text>
          <Text style={s.when}>{timeAgo(post.createdAt)} · {shared ? `Shared with ${audienceName(post.audience, spaces)}` : waiting ? "Waiting to upload" : "Only you see it"}</Text>
        </View>
        <IconButton
          name="trash-outline"
          label="Remove post"
          onPress={() => confirm("Remove this post?", "Its photos are deleted from Inko, also in your spaces. The workout stays.", "Remove", () => useStore.getState().removePost(post.id))}
        />
      </View>
      <PostPhotos photos={post.photos} />
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${workout.name}`} onPress={open} style={({ pressed }) => [{ gap: space.sm }, pressed && { opacity: 0.75 }]}>
        <Text style={s.title}>{workout.name}</Text>
        {post.caption ? <Text style={s.note}>{post.caption}</Text> : null}
        <View style={s.stats}>
          <Stat label="Time" value={formatDuration(workoutDurationSeconds(workout))} />
          <Stat label="Volume" value={formatVolume(workoutVolume(workout), unit)} />
          <Stat label="Sets" value={String(workoutSetCount(workout))} />
          {prs > 0 ? <Stat label="PRs" value={String(prs)} accent /> : null}
        </View>
      </Pressable>
    </View>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, accent && { color: colors.accent }]}>{value}</Text>
    </View>
  );
}

const s = themedStyles(() => ({
  label: { color: colors.text, fontSize: 17, fontWeight: "700", marginBottom: space.md },
  spacesHead: { flexDirection: "row", alignItems: "center", minHeight: 36, marginBottom: space.sm },
  spaces: { flexDirection: "row", flexWrap: "wrap", gap: space.md, marginBottom: space.sm },
  space: { flexGrow: 1, flexBasis: 150, maxWidth: 280, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, gap: 4, borderWidth: 1, borderColor: colors.card },
  spaceAdd: { backgroundColor: "transparent", borderColor: colors.border, borderStyle: "dashed" },
  spaceIcons: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  empty: { color: colors.textMuted, fontSize: 14, marginBottom: space.md },
  groupName: { color: colors.text, fontSize: 14, fontWeight: "700" },
  groupMeta: { color: colors.textMuted, fontSize: 12 },
  filters: { flexDirection: "row", gap: space.sm, marginBottom: space.md },
  filter: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: radius.md, backgroundColor: colors.card },
  filterOn: { backgroundColor: colors.text },
  filterText: { color: colors.text, fontSize: 14, fontWeight: "600" },
  post: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md, gap: space.sm },
  who: { flexDirection: "row", alignItems: "center", gap: space.md },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 14, fontWeight: "800" },
  name: { color: colors.text, fontSize: 15, fontWeight: "700" },
  when: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  title: { color: colors.text, fontSize: 18, fontWeight: "800", marginTop: space.xs },
  note: { color: colors.text, fontSize: 14 },
  stats: { flexDirection: "row", paddingVertical: space.sm },
  statLabel: { color: colors.textMuted, fontSize: 12 },
  statValue: { color: colors.text, fontSize: 15, fontWeight: "700", marginTop: 2, fontVariant: ["tabular-nums"] },
  exercises: { gap: space.sm, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  exercise: { flexDirection: "row", alignItems: "center", gap: space.md },
  exName: { flex: 1, color: colors.text, fontSize: 14 },
  exBest: { color: colors.textMuted, fontSize: 13, fontVariant: ["tabular-nums"] },
  actions: { flexDirection: "row", gap: space.xl, paddingTop: space.sm },
  action: { flexDirection: "row", alignItems: "center", gap: 6 },
  actionText: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
}));
