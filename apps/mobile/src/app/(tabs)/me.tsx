import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { Text, TextInput } from "../../components/Text";
import { Cell, Grid, Section } from "../../components/web/Grid";
import { Button, Chip, IconButton, Screen } from "../../components/ui";
import { formatRest } from "../../lib/format";
import { deleteMyData, logOut } from "../../lib/account";
import { AREA_LABEL, BODY_AREAS } from "../../lib/injuries";
import { useLayout } from "../../lib/layout";
import { confirm, notify } from "../../lib/platform";
import { hush, say, unlockSpeaker } from "../../lib/speak";
import { checkLogin, flush, getSyncStatus, onSyncStatus, type SyncStatus } from "../../lib/sync";
import { voiceAvailable } from "../../lib/voiceApi";
import { useStore, type Store } from "../../store";
import { colors, font, radius, space, themedStyles, type ThemeChoice } from "../../theme";

const REST_CHOICES = [30, 60, 90, 120, 180, 240];

const THEMES: { id: ThemeChoice; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

/** Changes the voice settings, then lets the person hear the result. */
function setVoice(change: Partial<Pick<Store, "speakReplies" | "voice">>) {
  useStore.setState(change);
  if (!useStore.getState().speakReplies) return hush();
  unlockSpeaker();
  void say("Hi, I'm Inko. Bench, 60 kilos, 8 reps.", "en");
}

function syncText(status: SyncStatus, waiting: number): string {
  switch (status.state) {
    case "off":
      return "Saved on this phone only. Supabase keys aren't set yet.";
    case "syncing":
      return "Saving a copy to Supabase…";
    case "synced":
      return waiting ? `${waiting} change${waiting > 1 ? "s" : ""} waiting to be saved.` : "Everything is saved to Supabase.";
    case "waiting":
      return `Some changes aren't saved to Supabase yet. Will try again. ${status.error}`;
    case "signed_out":
      return "Sign in again to keep saving your workouts. Everything is still on this phone.";
  }
}

export default function Me() {
  const app = useLayout() === "app";
  const profile = useStore((s) => s.profile);
  const injuries = useStore((s) => s.injuries);
  const theme = useStore((s) => s.theme);
  const speakReplies = useStore((s) => s.speakReplies);
  const voice = useStore((s) => s.voice);
  const doubleCheck = useStore((s) => s.doubleCheck);
  const waiting = useStore((s) => s.syncQueue.length);
  const updateProfile = useStore((s) => s.updateProfile);
  const [name, setName] = useState(profile.name);
  // Signing in or logging out changes whose name this is while the screen stays open.
  useEffect(() => setName(profile.name), [profile.name]);
  const [status, setStatus] = useState(getSyncStatus());
  useEffect(() => onSyncStatus(setStatus), []);
  useFocusEffect(useCallback(() => void checkLogin(), []));
  const router = useRouter();
  const posts = useStore((st) => st.posts.length);
  const plan = useStore((st) => st.plan ?? st.planDraft);
  const accountEmail = useStore((s) => s.accountEmail);
  /** What the app is busy with, so nobody starts logging out twice. */
  const [busy, setBusy] = useState<"logout" | "delete" | null>(null);

  const doLogOut = async (evenIfUnsaved = false) => {
    setBusy("logout");
    const result = await logOut(evenIfUnsaved).catch(() => "failed" as const);
    setBusy(null);
    if (result === "failed") notify("Couldn't log out", "Something went wrong on this phone. Try again.");
    if (result === "unsaved") {
      confirm(
        "Some changes aren't saved",
        "They couldn't be uploaded, so logging out now deletes them for good. Check your internet and try again.",
        "Log out anyway",
        () => void doLogOut(true),
        { cancelLabel: "Stay signed in" },
      );
    }
  };

  const askLogOut = () => {
    if (useStore.getState().active) {
      return notify("Finish your workout first", "You have a workout in progress. Finish or discard it, then log out.");
    }
    confirm("Log out?", "Your workouts stay in your account and are removed from this phone. Sign in to get them back." + (posts > 0 || plan ? " Your posts, their photos and your uploaded plan are only on this device, so they will be deleted." : ""), "Log out", () => void doLogOut(), {
      tone: "primary",
    });
  };

  const doDelete = async () => {
    setBusy("delete");
    const result = await deleteMyData();
    setBusy(null);
    if (result.ok) setName("");
    else notify("Couldn't delete everything", result.message);
  };

  return (
    <Screen title="Me">
      <Grid>
        <Cell wide={6} medium={6}>
          <Section title="Profile" fill={false} style={{ gap: space.sm }}>
            <Text style={font.small}>Name</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              onBlur={() => (name.trim() ? name.trim() !== profile.name && updateProfile({ name: name.trim() }) : setName(profile.name))}
              onSubmitEditing={() => name.trim() && updateProfile({ name: name.trim() })}
              placeholder="What should Inko call you?"
              placeholderTextColor={colors.textFaint}
              maxLength={40}
              style={s.input}
            />
          </Section>
          <Section title="Weekly goal" fill={false} style={s.stepper}>
            <IconButton
              name="remove-circle-outline"
              label="Fewer days"
              size={30}
              color={colors.accent}
              onPress={() => updateProfile({ weeklyGoal: Math.max(1, profile.weeklyGoal - 1) })}
            />
            <View style={{ alignItems: "center", flex: 1 }}>
              <Text style={s.big}>{profile.weeklyGoal}</Text>
              <Text style={font.small}>workout days a week</Text>
            </View>
            <IconButton
              name="add-circle-outline"
              label="More days"
              size={30}
              color={colors.accent}
              onPress={() => updateProfile({ weeklyGoal: Math.min(7, profile.weeklyGoal + 1) })}
            />
          </Section>
          <Section title="Injuries" bare fill={false}>
            <View style={s.chips}>
              {BODY_AREAS.map((a) => (
                <Chip key={a} label={AREA_LABEL[a]} active={injuries.includes(a)} onPress={() => useStore.getState().toggleInjury(a)} />
              ))}
            </View>
            <Text style={[font.small, { marginTop: space.sm }]}>
              Inko warns you before you add an exercise that loads these. You can also say “I have a shoulder injury” during a workout. General guidance, not
              medical advice. The list stays on this phone.
            </Text>
          </Section>
        </Cell>
        <Cell wide={6} medium={6}>
          {voiceAvailable ? (
            <>
              <Section title="Spoken replies" bare fill={false}>
                <View style={s.chips}>
                  <Chip label="On" active={speakReplies} onPress={() => setVoice({ speakReplies: true })} />
                  <Chip label="Off" active={!speakReplies} onPress={() => setVoice({ speakReplies: false })} />
                </View>
                <Text style={[font.small, { marginTop: space.sm }]}>
                  {speakReplies ? "Inko says each voice reply aloud." : "Inko shows its replies but doesn't say them."}
                </Text>
              </Section>
              {speakReplies ? (
                <Section title="Inko's voice" bare fill={false}>
                  <View style={s.chips}>
                    <Chip label="Male" active={voice === "male"} onPress={() => setVoice({ voice: "male" })} />
                    <Chip label="Female" active={voice === "female"} onPress={() => setVoice({ voice: "female" })} />
                  </View>
                </Section>
              ) : null}
              <Section title="Double-check my sets" bare fill={false}>
                <View style={s.chips}>
                  <Chip label="On" active={doubleCheck} onPress={() => useStore.setState({ doubleCheck: true })} />
                  <Chip label="Off" active={!doubleCheck} onPress={() => useStore.setState({ doubleCheck: false })} />
                </View>
                <Text style={[font.small, { marginTop: space.sm }]}>
                  {doubleCheck
                    ? "If Inko isn't sure it understood you, it asks you to say it again."
                    : "Inko asks less often, so check the numbers after you speak."}
                </Text>
              </Section>
            </>
          ) : null}
          <Section title="Appearance" bare fill={false}>
            <View style={s.chips}>
              {THEMES.map((t) => (
                <Chip key={t.id} label={t.label} active={theme === t.id} onPress={() => useStore.setState({ theme: t.id })} />
              ))}
            </View>
            <Text style={[font.small, { marginTop: space.sm }]}>{`Auto follows your ${app ? "phone" : "device"}'s setting.`}</Text>
          </Section>
          <Section title="Units" bare fill={false}>
            <View style={s.chips}>
              <Chip label="Kilograms (kg)" active={profile.unit === "kg"} onPress={() => updateProfile({ unit: "kg" })} />
              <Chip label="Pounds (lb)" active={profile.unit === "lb"} onPress={() => updateProfile({ unit: "lb" })} />
            </View>
          </Section>
          <Section title="Default rest between sets" bare fill={false}>
            <View style={s.chips}>
              {REST_CHOICES.map((r) => (
                <Chip key={r} label={formatRest(r)} active={profile.defaultRestSeconds === r} onPress={() => updateProfile({ defaultRestSeconds: r })} />
              ))}
            </View>
            <Text style={[font.small, { marginTop: space.sm }]}>Used for new exercises. Change it per exercise during a workout.</Text>
          </Section>
          {status.state === "off" ? null : (
            <Section title="Account" fill={false} style={{ gap: space.md }}>
              {accountEmail ? (
                <>
                  <Text style={font.body}>{accountEmail}</Text>
                  {status.state === "signed_out" ? <Button label="Sign in again" variant="primary" onPress={() => router.push("/account")} /> : null}
                  <Button
                    label={busy === "logout" ? "Saving, then logging out…" : "Log out"}
                    icon="log-out-outline"
                    onPress={askLogOut}
                    disabled={busy !== null}
                  />
                </>
              ) : (
                <>
                  <Text style={font.body}>You're using Inko as a guest.</Text>
                  <Text style={font.small}>If you remove the app or clear the browser, you can't get your workouts back. Create an account to keep them.</Text>
                  <Button label="Create account" variant="primary" onPress={() => router.push("/account?mode=create")} />
                  <Button label="Sign in" onPress={() => router.push("/account?mode=signin")} />
                </>
              )}
            </Section>
          )}
          <Section title="Your data" fill={false} style={{ gap: space.md }}>
            <Text style={font.body}>{syncText(status, waiting)}</Text>
            {status.state !== "off" ? <Button small label="Save now" icon="cloud-upload-outline" onPress={() => void flush()} /> : null}
          </Section>

          <Button
            label={busy === "delete" ? "Deleting…" : status.state === "off" ? "Delete all data on this phone" : "Delete all my data"}
            variant="danger"
            disabled={busy !== null}
            style={app && { marginTop: space.xl }}
            onPress={() =>
              confirm(
                "Delete everything?",
                status.state === "off"
                  ? "All workouts, routines and settings on this phone will be deleted."
                  : `All your workouts, routines and settings will be deleted from this phone and from Supabase, and you leave your spaces. This can't be undone.${accountEmail ? " Your email stays registered." : ""}`,
                "Delete",
                () => void doDelete(),
              )
            }
          />
          <Text style={[font.tiny, { textAlign: "center", marginTop: space.lg }]}>Inko prototype</Text>
        </Cell>
      </Grid>
    </Screen>
  );
}

const s = themedStyles(() => ({
  input: {
    backgroundColor: colors.cardRaised,
    color: colors.text,
    borderRadius: radius.sm,
    paddingHorizontal: space.md,
    paddingVertical: 10,
    fontSize: 16,
  },
  stepper: { flexDirection: "row", alignItems: "center" },
  big: { fontSize: 32, fontWeight: "800", color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
}));
