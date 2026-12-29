/** Around the story: Home's offer to see it, when it should show, and sharing it. */
import { useRouter } from "expo-router";
import { useEffect, useMemo, useState, type RefObject } from "react";
import { Image, Linking, Pressable, View } from "react-native";
import { audienceName, type Audience } from "../lib/audience";
import { useDemo } from "../lib/demoMode";
import { keepPhoto } from "../lib/photos";
import { buzz, notify, useNow } from "../lib/platform";
import { dueRecap, FROM, recapFacts, recapWords, seen, STEP, TO, withLink, type Log, type Of, type Recap, type RecapSettings } from "../lib/recap";
import { canRecord, forFeed, shareVideo } from "../lib/recapVideo";
import { formatTime } from "../lib/reminders";
import { copyWords, makePicture, openShareSheet, savePicture, type SharePicture } from "../lib/shareOut";
import { postLink } from "../lib/shareWorkout";
import { spacesAvailable, useSpaces } from "../lib/spaces";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";
import type { PlayerHandle } from "./RecapPlayer";
import { AskAudience } from "./AskAudience";
import { Text } from "./Text";
import { Button, Icon, IconButton, Toggle } from "./ui";

const MOST_PHOTOS = 4;

export function useLog(): Log {
  const workouts = useStore((st) => st.workouts);
  const days = useStore((st) => st.days);
  const profile = useStore((st) => st.profile);
  const proteinGoal = useStore((st) => st.proteinGoal);
  return useMemo(() => ({ workouts, days, profile, proteinGoal }), [workouts, days, profile, proteinGoal]);
}

const change = (part: Partial<RecapSettings>) => useStore.setState((st) => ({ recap: { ...st.recap, ...part } }));
export const markSeen = (of: Of, key: string) => useStore.setState((st) => ({ recap: seen(st.recap, of, key) }));

/** Always there on Progress. */
export function RecapLinks() {
  const router = useRouter();
  return (
    <View style={{ flexDirection: "row", gap: space.sm }}>
      <Button style={{ flex: 1 }} icon="play-circle-outline" label="My day" onPress={() => router.push("/recap?of=day")} />
      <Button style={{ flex: 1 }} icon="play-circle-outline" label="My week" onPress={() => router.push("/recap?of=week")} />
    </View>
  );
}

/** On Home when the evening or Sunday the person chose has come. Nothing otherwise. */
export function RecapDue() {
  const router = useRouter();
  const log = useLog();
  const settings = useStore((st) => st.recap);
  const now = useNow(60_000);
  const due = useMemo(() => dueRecap(settings, log, new Date(now)), [settings, log, now]);
  if (!due) return null;
  const what = due.of === "day" ? "day" : "week";
  return (
    <View style={s.due}>
      <Pressable accessibilityRole="button" onPress={() => router.push(`/recap?of=${due.of}&key=${due.key}`)} style={({ pressed }) => [s.dueMain, pressed && { opacity: 0.7 }]}>
        <Icon name="play-circle" size={32} color={colors.accent} />
        <View style={{ flex: 1 }}>
          <Text style={[font.body, { fontWeight: "700" }]}>{`Your ${what} is ready to watch`}</Text>
          <Text style={font.small}>What you lifted, ate and gained</Text>
        </View>
      </Pressable>
      <IconButton name="close" label="Not now" onPress={() => markSeen(due.of, due.key)} />
    </View>
  );
}

export function RecapWhen() {
  const { afterWorkout, daily, weekly, time } = useStore((st) => st.recap);
  return (
    <View style={{ gap: space.md }}>
      <Toggle label="After each workout" hint="On the page that opens when you finish" on={afterWorkout} onChange={(on) => change({ afterWorkout: on })} />
      <Toggle label="At the end of the day" hint="On Home, if you trained or wrote down food" on={daily} onChange={(on) => change({ daily: on })} />
      <Toggle label="At the end of the week" hint="On Home on Sunday, and on Monday if you missed it" on={weekly} onChange={(on) => change({ weekly: on })} />
      {daily || weekly ? (
        <View style={s.time}>
          <Text style={[font.body, { flex: 1 }]}>From</Text>
          <IconButton name="remove" label="Earlier" onPress={() => change({ time: Math.max(FROM, time - STEP) })} />
          <Text style={s.clock} accessibilityLiveRegion="polite">
            {formatTime(time)}
          </Text>
          <IconButton name="add" label="Later" onPress={() => change({ time: Math.min(TO, time + STEP) })} />
        </View>
      ) : null}
    </View>
  );
}

/** Sharing. Food is left out unless the person adds it, because it's private everywhere else. */
export function RecapShare({ recap, food, onFood, hasFood, player }: { /** Without the food, unless it was added. */ recap: Recap; food: boolean; onFood: (on: boolean) => void; hasFood: boolean; player: RefObject<PlayerHandle | null> }) {
  const demo = useDemo((st) => st.on);
  const workouts = useStore((st) => st.workouts);
  const posts = useStore((st) => st.posts);
  const [busy, setBusy] = useState<"post" | "share" | "video" | null>(null);
  const [picture, setPicture] = useState<SharePicture | null>(null);
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  /** Who it went to, once it was posted. */
  const [posted, setPosted] = useState<{ to: Audience } | null>(null);
  const [asking, setAsking] = useState(false);
  const spaces = useSpaces((st) => st.list) ?? [];
  useEffect(() => () => void (picture && URL.revokeObjectURL(picture.uri)), [picture]);
  // Another story, or food added or left out: the picture shown would be the old one.
  useEffect(() => {
    setOpen(false);
    setPosted(null);
    setAsking(false);
    setCopied(false);
  }, [recap]);
  if (demo) return <Text style={font.small}>In your own Inko you can share this with friends or on social media. This one is made up.</Text>;

  const words = recapWords(recap);
  const text = withLink(words);
  const run = async (what: "post" | "share" | "video", task: () => Promise<void>, problem: string) => {
    setBusy(what);
    try {
      await task();
    } catch {
      notify("That didn't work", problem);
    } finally {
      setBusy(null);
    }
  };

  // A post belongs to a workout. One without a post first, so nothing already posted changes.
  const target = recap.workouts.find((w) => !posts.some((p) => p.workoutId === w.id)) ?? recap.workouts[0];
  const before = target && posts.find((p) => p.workoutId === target.id);

  const post = (to: Audience) =>
    run(
      "post",
      async () => {
        if (!target) return;
        if (before && before.photos.length >= MOST_PHOTOS) return notify("That post is full", `It already has ${MOST_PHOTOS} photos. Remove the post on the workout's page to share this instead.`);
        const made = await makePicture(recapFacts(recap, workouts), null);
        const photos = made ? [await keepPhoto(await forFeed(made))] : [];
        if (made) URL.revokeObjectURL(made.uri);
        useStore.getState().addPost({ workoutId: target.id, caption: (before?.caption || words).slice(0, 280), photos: [...(before?.photos ?? []), ...photos], audience: to });
        buzz("success");
        setPosted({ to });
        setAsking(false);
      },
      "It couldn't be posted. Try again.",
    );
  const share = () =>
    run(
      "share",
      async () => {
        const made = await makePicture(recapFacts(recap, workouts), null);
        setPicture(made);
        setOpen(!(await openShareSheet(text, made, null)));
      },
      "It couldn't be shared. Try again.",
    );
  const video = () =>
    run(
      "video",
      async () => {
        const file = await player.current!.record(recap);
        if (!(await shareVideo(file, text))) notify("Video saved", "It's in your downloads. Add it to a post anywhere you like.");
      },
      "Your browser couldn't make the video. The picture still works.",
    );
  const go = (site: "whatsapp" | "x") => void Linking.openURL(postLink(site, text)).catch(() => notify("That didn't open", "Try again, or copy the words instead."));

  return (
    <View style={{ gap: space.md }}>
      {hasFood ? <Toggle label="Include food" hint="Off, nobody you share with sees what you ate" on={food} disabled={!!busy} onChange={onFood} /> : null}
      {recap.workouts.length ? (
        posted ? (
          <View style={s.line}>
            <Icon name="checkmark-circle" size={18} color={colors.success} />
            <Text style={font.small}>{spacesAvailable ? `Posted to ${audienceName(posted.to, spaces)}` : "Posted to your feed"}</Text>
          </View>
        ) : asking ? (
          <AskAudience busy={busy === "post"} onPost={(to) => void post(to)} onCancel={() => setAsking(false)} />
        ) : (
          <Button label={busy === "post" ? "Posting…" : "Post to Community"} icon="people-outline" disabled={!!busy} onPress={() => (before ? void post(before.audience ?? null) : setAsking(true))} />
        )
      ) : null}
      {canRecord ? <Button label={busy === "video" ? "Recording, keep this open…" : "Share as a video"} icon="videocam-outline" disabled={!!busy} onPress={() => void video()} /> : null}
      <Button label="Share to social media" icon="share-social-outline" disabled={!!busy} onPress={() => (open ? setOpen(false) : void share())} />
      {open ? (
        <View style={s.panel}>
          {picture ? <Image source={{ uri: picture.uri }} style={s.picture} accessibilityLabel="Picture to share" /> : null}
          <View style={s.choices}>
            {picture ? <Button small style={s.choice} label="Save picture" icon="download-outline" onPress={() => savePicture(picture)} /> : null}
            <Button small style={s.choice} label="WhatsApp" icon="logo-whatsapp" onPress={() => go("whatsapp")} />
            <Button small style={s.choice} label="X" icon="logo-x" onPress={() => go("x")} />
            <Button
              small
              style={s.choice}
              label={copied ? "Copied" : "Copy words"}
              icon={copied ? "checkmark" : "copy-outline"}
              onPress={() => void copyWords(text).then(() => setCopied(true), () => notify("That didn't copy", "Your browser didn't allow it."))}
            />
          </View>
        </View>
      ) : null}
      <Text style={font.tiny}>{spacesAvailable ? before ? `This is added to the post you already made, for ${audienceName(before.audience, spaces)}.` : "You choose who sees it before it goes out. Only people in your spaces can." : "Community posts stay on this device, because Inko's online account isn't set up."}</Text>
    </View>
  );
}

const s = themedStyles(() => ({
  due: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.lg, paddingLeft: space.lg, paddingRight: space.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.accent },
  dueMain: { flex: 1, minHeight: 68, flexDirection: "row", alignItems: "center", gap: space.md },
  time: { flexDirection: "row", alignItems: "center", gap: space.sm },
  clock: { color: colors.text, fontSize: 18, fontWeight: "800", minWidth: 88, textAlign: "center", fontVariant: ["tabular-nums"] },
  line: { flexDirection: "row", alignItems: "center", gap: space.sm },
  panel: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  picture: { width: 176, height: 220, borderRadius: radius.md },
  choices: { flex: 1, minWidth: 170, gap: space.sm },
  choice: { minHeight: 44 },
}));
