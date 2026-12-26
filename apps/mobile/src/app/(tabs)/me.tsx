import { useEffect, useState } from "react";
import { View } from "react-native";
import { Text, TextInput } from "../../components/Text";
import { Button, Card, Chip, IconButton, Screen, SectionTitle } from "../../components/ui";
import { formatRest } from "../../lib/format";
import { confirm } from "../../lib/platform";
import { hush, say, unlockSpeaker } from "../../lib/speak";
import { flush, getSyncStatus, onSyncStatus, type SyncStatus } from "../../lib/sync";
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
  }
}

export default function Me() {
  const profile = useStore((s) => s.profile);
  const theme = useStore((s) => s.theme);
  const speakReplies = useStore((s) => s.speakReplies);
  const voice = useStore((s) => s.voice);
  const waiting = useStore((s) => s.syncQueue.length);
  const updateProfile = useStore((s) => s.updateProfile);
  const [name, setName] = useState(profile.name);
  const [status, setStatus] = useState(getSyncStatus());
  useEffect(() => onSyncStatus(setStatus), []);

  return (
    <Screen title="Me">
      <SectionTitle>Profile</SectionTitle>
      <Card style={{ gap: space.sm }}>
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
      </Card>

      <SectionTitle>Weekly goal</SectionTitle>
      <Card style={s.stepper}>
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
      </Card>

      {voiceAvailable ? (
        <>
          <SectionTitle>Spoken replies</SectionTitle>
          <View style={s.chips}>
            <Chip label="On" active={speakReplies} onPress={() => setVoice({ speakReplies: true })} />
            <Chip label="Off" active={!speakReplies} onPress={() => setVoice({ speakReplies: false })} />
          </View>
          <Text style={[font.small, { marginTop: space.sm }]}>
            {speakReplies ? "Inko says each voice reply aloud, in the language you spoke." : "Inko shows its replies but doesn't say them."}
          </Text>
          {speakReplies ? (
            <>
              <SectionTitle>Inko's voice</SectionTitle>
              <View style={s.chips}>
                <Chip label="Male" active={voice === "male"} onPress={() => setVoice({ voice: "male" })} />
                <Chip label="Female" active={voice === "female"} onPress={() => setVoice({ voice: "female" })} />
              </View>
            </>
          ) : null}
        </>
      ) : null}

      <SectionTitle>Appearance</SectionTitle>
      <View style={s.chips}>
        {THEMES.map((t) => (
          <Chip key={t.id} label={t.label} active={theme === t.id} onPress={() => useStore.setState({ theme: t.id })} />
        ))}
      </View>
      <Text style={[font.small, { marginTop: space.sm }]}>Auto follows your phone's setting.</Text>

      <SectionTitle>Units</SectionTitle>
      <View style={s.chips}>
        <Chip label="Kilograms (kg)" active={profile.unit === "kg"} onPress={() => updateProfile({ unit: "kg" })} />
        <Chip label="Pounds (lb)" active={profile.unit === "lb"} onPress={() => updateProfile({ unit: "lb" })} />
      </View>

      <SectionTitle>Default rest between sets</SectionTitle>
      <View style={s.chips}>
        {REST_CHOICES.map((r) => (
          <Chip key={r} label={formatRest(r)} active={profile.defaultRestSeconds === r} onPress={() => updateProfile({ defaultRestSeconds: r })} />
        ))}
      </View>
      <Text style={[font.small, { marginTop: space.sm }]}>Used for new exercises. Change it per exercise during a workout.</Text>

      <SectionTitle>Your data</SectionTitle>
      <Card style={{ gap: space.md }}>
        <Text style={font.body}>{syncText(status, waiting)}</Text>
        {status.state !== "off" ? <Button small label="Save now" icon="cloud-upload-outline" onPress={() => void flush()} /> : null}
        <Text style={font.small}>
          You're using a guest account. Removing the app or clearing the browser deletes your data. Sign-in comes later.
        </Text>
      </Card>

      <Button
        label="Delete all data on this phone"
        variant="danger"
        style={{ marginTop: space.xl }}
        onPress={() =>
          confirm("Delete everything?", "All workouts, routines and settings on this phone will be deleted.", "Delete", () => {
            useStore.getState().resetAll();
            setName("");
          })
        }
      />
      <Text style={[font.tiny, { textAlign: "center", marginTop: space.lg }]}>Inko prototype</Text>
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
