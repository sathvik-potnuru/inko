/**
 * Posting a workout outside Inko. On a phone it opens the phone's share sheet,
 * with Instagram, WhatsApp and the rest. A laptop has no such sheet, so it shows
 * the picture and a few places to post. Nothing leaves until the person posts it.
 */
import { useEffect, useRef, useState } from "react";
import { Image, Linking, View } from "react-native";
import { notify } from "../lib/platform";
import { copyWords, makePicture, openShareSheet, savePicture, type SharePicture } from "../lib/shareOut";
import { postLink, shareFacts, shareText } from "../lib/shareWorkout";
import { useStore } from "../store";
import { font, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Button } from "./ui";

/** @param photo the person's first photo, used as the picture's background */
export function SocialShare({ workoutId, caption, photo }: { workoutId: string; caption: string; photo: string | null }) {
  const workouts = useStore((st) => st.workouts);
  const unit = useStore((st) => st.profile.unit);
  const workout = workouts.find((w) => w.id === workoutId);
  const [picture, setPicture] = useState<SharePicture | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  /** What the picture was drawn with, so a new photo draws a new one. */
  const drawn = useRef<string | null>(null);
  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture.uri); }, [picture]);
  useEffect(() => setCopied(false), [caption]);
  // The choices close when the photo changes, because the picture shown would be the old one.
  useEffect(() => { if (drawn.current !== photo) setOpen(false); }, [photo]);
  if (!workout) return null;

  /** Only with the person's own words or photo. */
  const empty = !caption.trim() && !photo;
  const text = shareText(workout, workouts, unit, caption);
  const share = async () => {
    setBusy(true);
    try {
      const made = await makePicture(shareFacts(workout, workouts, unit), photo);
      drawn.current = photo;
      setPicture(made);
      setOpen(!(await openShareSheet(text, made, photo)));
    } catch {
      notify("That didn't work", "The workout couldn't be shared. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const go = (site: "whatsapp" | "x") => void Linking.openURL(postLink(site, text)).catch(() => notify("That didn't open", "Try again, or copy the words instead."));
  const copy = () => copyWords(text).then(() => setCopied(true), () => notify("That didn't copy", "Your browser didn't allow it."));

  return (
    <View style={{ gap: space.md }}>
      <Button label="Share to social media" icon="share-social-outline" disabled={busy || empty} onPress={() => (open ? setOpen(false) : void share())} />
      {open && !empty ? (
        <View style={s.panel}>
          {picture ? <Image source={{ uri: picture.uri }} style={s.picture} accessibilityLabel={`Picture of ${workout.name} to share`} /> : null}
          <View style={s.choices}>
            {picture ? <Button small style={s.choice} label="Save picture" icon="download-outline" onPress={() => savePicture(picture)} /> : null}
            <Button small style={s.choice} label="WhatsApp" icon="logo-whatsapp" onPress={() => go("whatsapp")} />
            <Button small style={s.choice} label="X" icon="logo-x" onPress={() => go("x")} />
            <Button small style={s.choice} label={copied ? "Copied" : "Copy words"} icon={copied ? "checkmark" : "copy-outline"} onPress={copy} />
            <Text style={font.tiny}>WhatsApp and X open with your words. Save the picture to add it there, or to post on Instagram.</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const s = themedStyles(() => ({
  panel: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  picture: { width: 176, height: 220, borderRadius: radius.md },
  choices: { flex: 1, minWidth: 170, gap: space.sm },
  choice: { minHeight: 44 },
}));
