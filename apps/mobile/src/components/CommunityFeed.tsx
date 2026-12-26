/** Home's Community view: workouts from people you follow and your groups. */
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { exerciseById } from "../lib/exercises";
import { communityFeed, GROUPS, initials, timeAgo, type FeedPost } from "../lib/community";
import { formatDuration, formatVolume } from "../lib/format";
import { useStore } from "../store";
import { colors, muscleColors, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon } from "./ui";

type Filter = "all" | "following" | "groups";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "following", label: "Following" },
  { id: "groups", label: "Groups" },
];

export function CommunityFeed() {
  const [filter, setFilter] = useState<Filter>("all");
  const posts = useMemo(() => communityFeed(), []);
  const shown = posts.filter((p) => filter === "all" || (filter === "groups" ? p.group : !p.group));

  return (
    <View>
      <View style={s.notice}>
        <Icon name="information-circle-outline" size={16} color={colors.textMuted} />
        <Text style={s.noticeText}>Sample feed for now. Real friends and groups come with sign-in.</Text>
      </View>

      <Text style={s.label}>Your groups</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.groups} style={s.groupsScroll}>
        {GROUPS.map((g) => (
          <View key={g.id} style={s.group}>
            <View style={[s.groupIcon, { backgroundColor: muscleColors[g.tint] + "26" }]}>
              <Icon name="people" size={16} color={muscleColors[g.tint]} />
            </View>
            <Text style={s.groupName} numberOfLines={1}>
              {g.name}
            </Text>
            <Text style={s.groupMeta}>{g.members} members</Text>
          </View>
        ))}
      </ScrollView>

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
            {post.group ? ` · ${post.group.name}` : " · Following"}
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
          const color = muscleColors[info.muscleGroup] ?? colors.accent;
          return (
            <View key={e.exerciseId} style={s.exercise}>
              <View style={[s.exBadge, { backgroundColor: color + "26" }]}>
                <Text style={[s.exBadgeText, { color }]}>{info.name.charAt(0)}</Text>
              </View>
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

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={[s.statValue, accent && { color: colors.accent }]}>{value}</Text>
    </View>
  );
}

const s = themedStyles(() => ({
  notice: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    marginBottom: space.lg,
  },
  noticeText: { flex: 1, color: colors.textMuted, fontSize: 13 },
  label: { color: colors.text, fontSize: 17, fontWeight: "700", marginBottom: space.md },
  groupsScroll: { marginHorizontal: -space.lg },
  groups: { gap: space.md, paddingHorizontal: space.lg },
  group: { width: 138, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.md, gap: 4 },
  groupIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  groupName: { color: colors.text, fontSize: 14, fontWeight: "700" },
  groupMeta: { color: colors.textMuted, fontSize: 12 },
  filters: { flexDirection: "row", gap: space.sm, marginTop: space.xl, marginBottom: space.md },
  filter: { paddingVertical: 8, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.card },
  filterOn: { backgroundColor: colors.text },
  filterText: { color: colors.text, fontSize: 14, fontWeight: "600" },
  post: { backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, marginBottom: space.md, gap: space.sm },
  who: { flexDirection: "row", alignItems: "center", gap: space.md },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  avatarText: { fontSize: 14, fontWeight: "800" },
  name: { color: colors.text, fontSize: 15, fontWeight: "700" },
  when: { color: colors.textMuted, fontSize: 12, marginTop: 1 },
  title: { color: colors.text, fontSize: 18, fontWeight: "800", marginTop: space.xs, letterSpacing: -0.3 },
  note: { color: colors.text, fontSize: 14 },
  stats: { flexDirection: "row", paddingVertical: space.sm },
  statLabel: { color: colors.textMuted, fontSize: 12 },
  statValue: { color: colors.text, fontSize: 15, fontWeight: "700", marginTop: 2, fontVariant: ["tabular-nums"] },
  exercises: { gap: space.sm, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  exercise: { flexDirection: "row", alignItems: "center", gap: space.md },
  exBadge: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  exBadgeText: { fontSize: 13, fontWeight: "800" },
  exName: { flex: 1, color: colors.text, fontSize: 14 },
  exBest: { color: colors.textMuted, fontSize: 13, fontVariant: ["tabular-nums"] },
  actions: { flexDirection: "row", gap: space.xl, paddingTop: space.sm },
  action: { flexDirection: "row", alignItems: "center", gap: 6 },
  actionText: { color: colors.textMuted, fontSize: 14, fontWeight: "600" },
}));
