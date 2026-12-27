/** Making a space, or joining one with a code (`?join=1`). */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Problem, ShareSwitch } from "../../components/SpaceParts";
import { Text, TextInput } from "../../components/Text";
import { Button, Chip, IconButton, usePageStyle } from "../../components/ui";
import { cleanCode, createSpace, joinSpace, KIND, MAX_SPACE_NAME, showCode, SpaceProblem, type SpaceKind } from "../../lib/spaces";
import { colors, font, radius, space, themedStyles } from "../../theme";

export default function NewSpace() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pageStyle = usePageStyle();
  const params = useLocalSearchParams<{ kind?: string; join?: string }>();
  const joining = params.join === "1";
  const [kind, setKind] = useState<SpaceKind>(params.kind === "family" ? "family" : "friends");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [share, setShare] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const ready = !joining || code.length === 12;

  const go = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const id = joining ? await joinSpace(code, share) : await createSpace(kind, name.trim() || KIND[kind].label, share);
      router.replace(`/space/${id}`);
    } catch (e) {
      setProblem(e instanceof SpaceProblem ? e.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  };

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/community"))} size={24} color={colors.text} />
        <Text style={font.heading} accessibilityRole="header">
          {joining ? "Join a space" : "New space"}
        </Text>
      </View>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {joining ? (
          <>
            <Text style={font.body}>Enter the code you were sent.</Text>
            <TextInput
              value={showCode(code)}
              onChangeText={(t) => {
                setCode(cleanCode(t));
                setProblem(null);
              }}
              onSubmitEditing={() => void go()}
              accessibilityLabel="Invite code"
              placeholder="ABCD-1234-EF56"
              placeholderTextColor={colors.textFaint}
              autoCapitalize="characters"
              autoCorrect={false}
              autoFocus
              style={[s.input, s.code]}
            />
          </>
        ) : (
          <>
            <View style={s.chips}>
              {(["friends", "family"] as const).map((k) => (
                <Chip key={k} label={KIND[k].label} active={kind === k} onPress={() => setKind(k)} />
              ))}
            </View>
            <TextInput
              value={name}
              onChangeText={setName}
              onSubmitEditing={() => void go()}
              accessibilityLabel="Name of the space"
              placeholder={`Name, such as "${kind === "family" ? "Home team" : "Gym gang"}"`}
              placeholderTextColor={colors.textFaint}
              maxLength={MAX_SPACE_NAME}
              style={s.input}
            />
          </>
        )}
        <ShareSwitch on={share} onChange={setShare} />
        {problem ? <Problem text={problem} /> : null}
        <Button variant="primary" label={busy ? (joining ? "Joining…" : "Making it…") : joining ? "Join" : "Make space"} onPress={() => void go()} disabled={!ready || busy} />
        <Text style={font.small}>Everyone in a space sees the names of its members. You can stop sharing or leave at any time.</Text>
      </ScrollView>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, minHeight: 48 },
  body: { gap: space.lg, padding: space.lg, width: "100%", maxWidth: 560 },
  chips: { flexDirection: "row", gap: space.sm },
  input: { backgroundColor: colors.card, color: colors.text, borderRadius: radius.md, paddingHorizontal: space.lg, minHeight: 54, fontSize: 16 },
  code: { fontSize: 20, letterSpacing: 1.5, fontWeight: "700" },
}));
