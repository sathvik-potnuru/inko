/**
 * The website's frame: the menu on the left and a bar on top with search. On a
 * tablet the menu shows only icons, and on a phone's browser the pages are icons
 * at the bottom. The installed app doesn't use it.
 */
import { Link, usePathname, useRouter, type Href } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { soundsLikeAQuestion } from "../../lib/ask";
import { searchExercises, MUSCLE_LABEL } from "../../lib/exercises";
import { formatClock } from "../../lib/format";
import { guideRef } from "../../lib/guideTargets";
import { hasBottomBar, hasMenu, useLayout, TOP_BAR } from "../../lib/layout";
import { useNow } from "../../lib/platform";
import { daysThisWeek, streakHint, weekDays, weekStreak } from "../../lib/stats";
import { useStore } from "../../store";
import { colors, font, isDark, radius, space, themedStyles } from "../../theme";
import { AskMic, Examples, Reply, useAsk } from "../AskInko";
import { EquipmentIcon } from "../EquipmentIcon";
import { Text, TextInput } from "../Text";
import { Icon, IconButton, type IconName } from "../ui";

const PAGES: { href: Href; label: string; icon: IconName; /** Other pages that belong to it. */ also?: string[] }[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/train", label: "Train", icon: "barbell", also: ["/routine", "/exercise", "/workout", "/equipment", "/warmup", "/plan"] },
  { href: "/progress", label: "Progress", icon: "stats-chart", also: ["/history", "/muscle", "/records"] },
  { href: "/community", label: "Community", icon: "people", also: ["/space"] },
  { href: "/me", label: "Me", icon: "person" },
];

const isOn = (p: (typeof PAGES)[number], path: string) => path === p.href || !!p.also?.some((a) => path.startsWith(a));

export function Shell({ children }: { children: ReactNode }) {
  const layout = useLayout();
  const path = usePathname();
  const menu = hasMenu(layout, path);

  // The page keeps its place here at every width, so resizing never restarts a workout or voice.
  return (
    <View style={s.shell}>
      {menu && layout !== "narrow" ? <Sidebar path={path} small={layout === "medium"} /> : null}
      <View style={{ flex: 1 }}>
        {menu ? <TopBar path={path} narrow={layout === "narrow"} /> : null}
        <View style={{ flex: 1 }}>{children}</View>
        {hasBottomBar(layout, path) ? <BottomBar path={path} /> : null}
      </View>
    </View>
  );
}

function BottomBar({ path }: { path: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View role="navigation" style={[s.bottom, { paddingBottom: insets.bottom }]}>
      {PAGES.map((p) => {
        const on = isOn(p, path);
        return (
          <Link key={p.label} href={p.href} dismissTo asChild>
            <Pressable accessibilityLabel={p.label} aria-current={on ? "page" : undefined} style={s.tab}>
              <View ref={p.href === "/progress" ? guideRef("progress") : undefined}>
                <Icon name={on ? p.icon : (`${p.icon}-outline` as IconName)} size={22} color={on ? colors.accent : colors.textMuted} />
              </View>
              <Text style={[s.tabText, on && { color: colors.accent }]} numberOfLines={1}>
                {p.label}
              </Text>
            </Pressable>
          </Link>
        );
      })}
    </View>
  );
}

function Sidebar({ path, small = false }: { path: string; small?: boolean }) {
  const workouts = useStore((st) => st.workouts);
  const goal = useStore((st) => st.profile.weeklyGoal);
  const streak = weekStreak(workouts, goal);
  const days = daysThisWeek(workouts);
  const hint = streakHint(streak, days, goal);
  return (
    <View role="navigation" style={[s.side, small && s.sideSmall]}>
      <View style={[s.logo, small && { paddingHorizontal: 0 }]} accessible accessibilityRole="image" accessibilityLabel="inko">
        <View style={{ alignItems: "center" }}>
          <Text style={s.logoText}>ı</Text>
          <View style={s.logoDot} />
        </View>
        {small ? null : <Text style={[s.logoText, { marginLeft: 1.5 }]}>nko</Text>}
      </View>
      {PAGES.map((p) => (
        <MenuLink key={p.label} {...p} small={small} on={isOn(p, path)} />
      ))}
      <View style={{ flex: 1 }} />
      {small ? null : (
        <View style={s.streak}>
          <Text style={s.streakTitle}>{streak}-week streak</Text>
          <Text style={font.small}>
            {days} of {goal} days this week
          </Text>
          {hint ? <Text style={font.small}>{hint}</Text> : null}
          <View style={s.week}>
            {weekDays(workouts).map((d) => (
              <View
                key={d.key}
                accessible
                accessibilityLabel={`${d.name}${d.done ? ", trained" : ""}`}
                style={[s.day, d.today && s.dayToday, d.done && s.dayDone]}
              >
                <Text style={[s.dayText, d.done && { color: colors.onAccent }]}>{d.letter}</Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function MenuLink({ href, label, icon, on, small }: { href: Href; label: string; icon: IconName; on: boolean; small: boolean }) {
  const [over, setOver] = useState(false);
  return (
    <Link href={href} dismissTo asChild>
      <Pressable
        accessibilityLabel={label}
        aria-current={on ? "page" : undefined}
        onHoverIn={() => setOver(true)}
        onHoverOut={() => setOver(false)}
        style={StyleSheet.flatten([s.link, small && s.linkSmall, over && { backgroundColor: colors.card }, on && { backgroundColor: colors.cardRaised }])}
      >
        <View ref={href === "/progress" ? guideRef("progress") : undefined}>
          <Icon name={on ? icon : (`${icon}-outline` as IconName)} size={20} color={on ? colors.accent : colors.textMuted} />
        </View>
        {small ? null : <Text style={[s.linkText, on && { color: colors.text, fontWeight: "700" }]}>{label}</Text>}
      </Pressable>
    </Link>
  );
}

function TopBar({ path, narrow }: { path: string; narrow: boolean }) {
  const router = useRouter();
  const name = useStore((st) => st.profile.name);
  return (
    <View style={[s.top, narrow && { paddingHorizontal: space.md }]}>
      <View style={{ flex: 1 }}>{path === "/exercises" ? null : <Search key={path} narrow={narrow} inWorkout={path === "/workout"} />}</View>
      {path === "/" || path === "/workout" ? null : <Resume small={narrow} />}
      <IconButton
        name={isDark() ? "sunny-outline" : "moon-outline"}
        label={isDark() ? "Use light colours" : "Use dark colours"}
        size={20}
        color={colors.text}
        onPress={() => useStore.setState({ theme: isDark() ? "light" : "dark" })}
      />
      {/* On a phone, Me is one of the icons at the bottom. */}
      {narrow ? null : (
        <Pressable accessibilityRole="button" accessibilityLabel="Me" onPress={() => router.dismissTo("/me")} style={s.me}>
          <Text style={s.meText}>{name.charAt(0).toUpperCase() || "?"}</Text>
        </Pressable>
      )}
    </View>
  );
}

function Resume({ small }: { small: boolean }) {
  const active = useStore((st) => st.active);
  const router = useRouter();
  const now = useNow();
  if (!active) return null;
  const clock = formatClock((now - new Date(active.startedAt).getTime()) / 1000);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Resume ${active.name}`}
      onPress={() => router.push("/workout")}
      style={({ pressed }) => [s.resume, pressed && { opacity: 0.8 }]}
    >
      <Icon name="play" size={14} color={colors.onAccent} />
      <Text style={s.resumeText} numberOfLines={1}>
        {small ? clock : `${active.name} · ${clock}`}
      </Text>
    </Pressable>
  );
}

const RESULTS = 6;

/**
 * Finds an exercise, or asks Inko about past workouts, from any page. "/" jumps to it.
 *
 * @param inWorkout hides the mic: a workout has its own, and two would confuse
 */
function Search({ narrow, inWorkout }: { narrow: boolean; inWorkout: boolean }) {
  const ask = useAsk();
  const router = useRouter();
  const box = useRef<ComponentRef<typeof View>>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const typed = query.trim();
  const found = typed ? searchExercises(query, null) : [];
  const answering = ask.busy || ask.reply !== null;

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const node = () => box.current as unknown as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      const typing = (e.target as HTMLElement).closest?.("input, textarea");
      if (e.key !== "/" || typing) return;
      e.preventDefault();
      node()?.querySelector("input")?.focus();
    };
    const outside = (e: Event) => {
      if (!node()?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, []);

  const go = (href: Href) => {
    setOpen(false);
    setQuery("");
    router.push(href);
  };
  const askTyped = () => {
    setOpen(true);
    void ask.send({ text: typed });
  };
  const submit = () => {
    if (!typed) return;
    // A phrase that is no exercise is probably a question too, in any language.
    if (ask.available && (soundsLikeAQuestion(typed) || (found.length === 0 && /\s/.test(typed)))) askTyped();
    else go({ pathname: "/exercises", params: { q: typed } });
  };
  return (
    <View ref={box} style={s.search}>
      <Icon name="search" size={17} color={colors.textMuted} />
      <TextInput
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setOpen(true);
          ask.clear();
        }}
        onFocus={() => setOpen(true)}
        onSubmitEditing={submit}
        // The answer opens below, so the cursor stays for the next question.
        submitBehavior="submit"
        accessibilityLabel="Search exercises or ask Inko"
        placeholder={narrow ? "Search or ask Inko" : "Search exercises or ask Inko"}
        placeholderTextColor={colors.textMuted}
        autoCorrect={false}
        style={s.searchInput}
      />
      {inWorkout ? null : <AskMic ask={ask} onStart={() => { setQuery(""); setOpen(true); }} />}
      {open && (typed || answering || ask.listening || ask.examples.length > 0) ? (
        <View style={s.results}>
          {answering || ask.listening ? (
            <View style={s.reply}>
              <Reply ask={ask} />
            </View>
          ) : null}
          {typed && !answering && !ask.listening ? (
            <>
              {found.slice(0, RESULTS).map((e) => (
                <Pressable
                  key={e.id}
                  accessibilityRole="link"
                  onPress={() => go(`/exercise/${e.id}`)}
                  style={({ pressed }) => [s.result, pressed && { backgroundColor: colors.cardRaised }]}
                >
                  <EquipmentIcon exerciseId={e.id} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={font.body}>{e.name}</Text>
                    <Text style={font.small}>{MUSCLE_LABEL[e.muscleGroup]}</Text>
                  </View>
                </Pressable>
              ))}
              {found.length === 0 && !soundsLikeAQuestion(typed) ? <Text style={[font.small, { padding: space.md }]}>No exercise matches “{typed}”</Text> : null}
              {ask.available && (found.length === 0 || soundsLikeAQuestion(typed)) ? (
                <Pressable accessibilityRole="button" onPress={askTyped} style={({ pressed }) => [s.result, pressed && { backgroundColor: colors.cardRaised }]}>
                  <Icon name="chatbubble-ellipses-outline" size={20} color={colors.accent} />
                  <Text style={[font.body, { flex: 1 }]}>Ask Inko “{typed}”</Text>
                </Pressable>
              ) : null}
            </>
          ) : null}
          {!typed && !ask.listening && !ask.busy ? <Examples ask={ask} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => ({
  shell: { flex: 1, flexDirection: "row", backgroundColor: colors.bg },
  bottom: { flexDirection: "row", borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.bg },
  tab: { flex: 1, height: 60, alignItems: "center", justifyContent: "center", gap: 2 },
  tabText: { color: colors.textMuted, fontSize: 11, lineHeight: 16, fontWeight: "600" },
  side: { width: 240, padding: space.lg, paddingTop: 0, gap: 4, backgroundColor: colors.bg, borderRightWidth: 1, borderColor: colors.border },
  sideSmall: { width: 72, paddingHorizontal: space.md, alignItems: "center" },
  /** As tall as the top bar, so the two line up. */
  logo: { height: 64, flexDirection: "row", alignItems: "center", paddingHorizontal: space.md, marginBottom: space.sm },
  logoText: { color: colors.text, fontSize: 30, lineHeight: 36, fontWeight: "800" },
  /** The stem starts 12.8 px down, so there are about 4 px between them. */
  logoDot: { position: "absolute", top: 2, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  link: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.md, borderRadius: radius.md },
  linkSmall: { width: 48, height: 48, paddingHorizontal: 0, justifyContent: "center" },
  linkText: { color: colors.textMuted, fontSize: 15, fontWeight: "600" },
  streak: { gap: 2, padding: space.md, borderRadius: radius.md, backgroundColor: colors.card },
  streakTitle: { color: colors.text, fontSize: 15, fontWeight: "700" },
  week: { flexDirection: "row", justifyContent: "space-between", marginTop: space.sm },
  day: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", borderWidth: 1.5, borderColor: "transparent" },
  dayToday: { borderColor: colors.textFaint },
  dayDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  dayText: { color: colors.textMuted, fontSize: 11, lineHeight: 15, fontWeight: "700" },
  /** Above the page, so the search results aren't covered. */
  top: {
    zIndex: 20,
    minHeight: TOP_BAR,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.xl,
    borderBottomWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  me: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.cardRaised },
  meText: { color: colors.text, fontSize: 15, fontWeight: "700" },
  resume: {
    height: 38,
    maxWidth: 240,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
  },
  resumeText: { flexShrink: 1, color: colors.onAccent, fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
  search: {
    width: "100%",
    maxWidth: 440,
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  searchInput: { flex: 1, minWidth: 0, height: 40, color: colors.text, fontSize: 15 },
  results: {
    position: "absolute",
    top: 46,
    left: 0,
    right: 0,
    minWidth: 240,
    padding: space.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  reply: { paddingHorizontal: space.sm },
  result: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.sm, borderRadius: radius.sm },
}));
