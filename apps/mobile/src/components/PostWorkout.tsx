/**
 * Photos and a few words after a workout, posted to the feed or shared outside
 * Inko. Before posting, the person chooses who sees it.
 */
import { useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, Image, Pressable, View } from "react-native";
import { audienceName, type Audience } from "../lib/audience";
import { useDemo } from "../lib/demoMode";
import { useLayout } from "../lib/layout";
import { keepPhoto } from "../lib/photos";
import { FEED_WIDTH, hasCamera, pickPhotos, takePhoto } from "../lib/pickFile";
import { buzz, confirm, notify } from "../lib/platform";
import { spacesAvailable, useSpaces } from "../lib/spaces";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";
import { AskAudience } from "./AskAudience";
import { PostPhotos } from "./PostPhotos";
import { SocialShare } from "./SocialShare";
import { Text, TextInput } from "./Text";
import { Button, Icon } from "./ui";

const MOST_PHOTOS = 4;

export function PostWorkout({ workoutId }: { workoutId: string }) {
  const router = useRouter();
  const app = useLayout() === "app";
  const post = useStore((s) => s.posts.find((p) => p.workoutId === workoutId));
  /** Chosen but not posted yet, so still temporary. */
  const [photos, setPhotos] = useState<string[]>([]);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const spaces = useSpaces((st) => st.list) ?? [];
  const demo = useDemo((st) => st.on);
  const room = MOST_PHOTOS - photos.length;
  /** Nothing of the person's own yet, so there is nothing to post. */
  const empty = !caption.trim() && photos.length === 0;

  if (post) {
    return (
      <View style={{ gap: space.md }}>
        <PostPhotos photos={post.photos} />
        {post.caption ? <Text style={font.body}>{post.caption}</Text> : null}
        <View style={s.line}>
          <Icon name="checkmark-circle" size={18} color={colors.success} />
          <Text style={[font.small, { flex: 1 }]}>{spacesAvailable && !demo ? `Posted to ${audienceName(post.audience, spaces)}` : "Posted to your feed"}</Text>
        </View>
        <View style={s.buttons}>
          <Button
            small
            label="See it in Community"
            onPress={() => (app ? router.dismissTo({ pathname: "/", params: { show: "community", at: String(Date.now()) } }) : router.push("/community"))}
          />
          <Button
            small
            variant="ghost"
            label="Remove post"
            onPress={() => confirm("Remove this post?", "Its photos are deleted from Inko, also in your spaces. The workout stays.", "Remove", () => useStore.getState().removePost(post.id))}
          />
        </View>
        <SocialShare workoutId={workoutId} caption={post.caption} photo={post.photos[0] ?? null} />
      </View>
    );
  }

  const run = async (task: () => Promise<void>, problem: string) => {
    setBusy(true);
    try {
      await task();
    } catch {
      notify("That didn't work", problem);
    } finally {
      setBusy(false);
    }
  };
  const choose = () =>
    run(async () => {
      const picked = await pickPhotos(room, FEED_WIDTH);
      setPhotos((had) => [...had, ...picked].slice(0, MOST_PHOTOS));
    }, "The photo couldn't be opened. Try another one.");
  const shoot = () =>
    run(async () => {
      const taken = await takePhoto(FEED_WIDTH);
      if (taken === "denied") notify("Camera is off", "Allow the camera for Inko in your phone's settings, or choose a photo instead.");
      else if (taken) setPhotos((had) => [...had, taken].slice(0, MOST_PHOTOS));
    }, "The photo couldn't be taken. Try again.");
  const send = (to: Audience) =>
    run(async () => {
      if (empty) return;
      const kept: string[] = [];
      for (const p of photos) kept.push(await keepPhoto(p));
      useStore.getState().addPost({ workoutId, caption, photos: kept, audience: to });
      setAsking(false);
      setPhotos([]);
      setCaption("");
      buzz("success");
    }, "The post couldn't be saved. Your photos are still here, so try again.");

  return (
    <View style={{ gap: space.md }}>
      <View style={s.photos}>
        {photos.map((p, i) => (
          <View key={p}>
            <Image source={{ uri: p }} style={s.photo} accessibilityLabel={`Photo ${i + 1}`} />
            <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${i + 1}`} hitSlop={10} onPress={() => setPhotos(photos.filter((x) => x !== p))} style={s.remove}>
              <Icon name="close" size={16} color={colors.text} />
            </Pressable>
          </View>
        ))}
        {room > 0 ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Add photos" disabled={busy} onPress={choose} style={({ pressed }) => [s.photo, s.add, pressed && { opacity: 0.7 }]}>
            {busy ? <ActivityIndicator color={colors.accent} /> : <Icon name="images-outline" size={24} color={colors.accent} />}
            <Text style={s.addText}>Add photos</Text>
          </Pressable>
        ) : null}
        {room > 0 && hasCamera ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Take a photo" disabled={busy} onPress={shoot} style={({ pressed }) => [s.photo, s.add, pressed && { opacity: 0.7 }]}>
            <Icon name="camera-outline" size={24} color={colors.accent} />
            <Text style={s.addText}>Take one</Text>
          </Pressable>
        ) : null}
      </View>
      <TextInput
        value={caption}
        onChangeText={setCaption}
        placeholder="How did it go?"
        accessibilityLabel="Caption"
        placeholderTextColor={colors.textFaint}
        maxLength={280}
        multiline
        style={s.caption}
      />
      {asking && !empty ? <AskAudience busy={busy} onPost={(to) => void send(to)} onCancel={() => setAsking(false)} /> : <Button label="Post to Community" icon="people-outline" disabled={busy || empty} onPress={() => setAsking(true)} />}
      <SocialShare workoutId={workoutId} caption={caption} photo={photos[0] ?? null} />
      {empty ? <Text style={font.small}>Write something or add a photo first, then you can post or share it.</Text> : null}
      <Text style={font.tiny}>{spacesAvailable ? "You choose who sees your post before it goes out. Only people in your spaces can." : "Posts stay on this device, because Inko's online account isn't set up."}</Text>
    </View>
  );
}

const s = themedStyles(() => ({
  photos: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  photo: { width: 96, height: 96, borderRadius: radius.md, backgroundColor: colors.cardRaised },
  add: { alignItems: "center", justifyContent: "center", gap: 4, backgroundColor: "transparent", borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.border },
  addText: { color: colors.text, fontSize: 12, fontWeight: "600" },
  remove: { position: "absolute", top: 4, right: 4, width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  caption: { minHeight: 48, color: colors.text, fontSize: 16, paddingVertical: 12, paddingHorizontal: space.lg, borderRadius: radius.md, backgroundColor: colors.cardRaised },
  line: { flexDirection: "row", alignItems: "center", gap: space.sm },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
}));
