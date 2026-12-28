/**
 * Appearance: light or dark, a ready-made theme, or your own colours.
 *
 * A ready-made theme is used as soon as it's tapped. Your own colours show in a
 * small sample first and are used on Save, because a new theme redraws every
 * screen, which is too slow to do while a slider moves.
 */
import { useState } from "react";
import { Pressable, useColorScheme, View } from "react-native";
import { create } from "zustand";
import { BackHeader } from "../components/BackHeader";
import { ColorPicker } from "../components/ColorPicker";
import { Text } from "../components/Text";
import { Button, Chip, Icon, Screen } from "../components/ui";
import { Cell, Grid, Section } from "../components/web/Grid";
import { useLayout } from "../lib/layout";
import { buildTheme, lookName, picksOf, presetsFor, SWATCHES, themeFor, type BuiltTheme, type Look, type PickName, type Picks, type Scheme } from "../lib/themes";
import { useStore } from "../store";
import { colors, font, isDark, radius, space, themedStyles, type ThemeChoice } from "../theme";

const MODES: { id: ThemeChoice; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

const PICKS: { id: PickName; label: string; hint: string }[] = [
  { id: "accent", label: "Accent", hint: "The main button and the current set" },
  { id: "bg", label: "Background", hint: "Behind everything" },
  { id: "text", label: "Text", hint: "Words and numbers" },
];

/**
 * Colours that aren't saved yet. Kept outside the page, because changing the
 * theme draws the page again from the start and would lose them.
 */
const useDrafts = create<Partial<Record<Scheme, Picks>>>(() => ({}));

export default function AppearancePage() {
  const choice = useStore((st) => st.theme);
  const looks = useStore((st) => st.looks);
  const phone = useColorScheme() === "light" ? "light" : "dark";
  const scheme: Scheme = isDark() ? "dark" : "light";
  const look = looks[scheme];
  const own = looks.own?.[scheme];
  const saved = picksOf(look, scheme);
  const draft = useDrafts((st) => st[scheme]);
  const picks = draft ?? saved;
  const [open, setOpen] = useState<PickName | null>("accent");

  const wear = (next: Look) => {
    useDrafts.setState({ [scheme]: undefined });
    const now = useStore.getState().looks;
    useStore.setState({ looks: { ...now, [scheme]: next, ...(typeof next === "string" ? null : { own: { ...now.own, [scheme]: next } }) } });
  };
  // Untouched colours show the theme as it really is. Inko's own isn't worked out from three colours.
  const built = draft ? buildTheme(scheme, draft) : themeFor(scheme, look);

  const layout = useLayout();
  /** A phone can't fit the sample above the sliders, so there it goes inside the colour that's open. */
  const small = layout === "app" || layout === "narrow";
  const sample = (
    <View style={{ gap: space.sm }}>
      <Sample theme={built} short={small && open !== null} />
      {draft && built.adjusted.length > 0 ? (
        <View style={s.note} accessibilityLiveRegion="polite">
          <Icon name="information-circle-outline" size={18} color={colors.textMuted} />
          <Text style={[font.small, { flex: 1 }]}>{explain(built.adjusted, scheme)}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <Screen header={<BackHeader title="Appearance" home="/me" />}>
      <Grid>
        <Cell wide={6} medium={12}>
          <Section title="Light or dark" fill={false} style={{ gap: space.md }}>
            <View style={s.row}>
              {MODES.map((m) => (
                <Chip key={m.id} raised label={m.label} active={choice === m.id} onPress={() => useStore.setState({ theme: m.id })} />
              ))}
            </View>
            {choice === "auto" ? <Text style={font.small}>Follows this device, which is {phone} now.</Text> : null}
          </Section>
          <Section title={scheme === "dark" ? "Dark themes" : "Light themes"} fill={false} style={{ gap: space.md }}>
            <View style={s.tiles} accessibilityRole="radiogroup">
              {presetsFor(scheme).map((p) => (
                <ThemeTile key={p.id} name={lookName(p.id, scheme)} theme={themeFor(scheme, p.id)} on={look === p.id} onPress={() => wear(p.id)} />
              ))}
              {own ? <ThemeTile name="Your own" theme={themeFor(scheme, own)} on={typeof look !== "string"} onPress={() => wear(own)} /> : null}
            </View>
            <Text style={font.small}>
              {scheme === "dark" ? "Light has its own theme. Tap Light above to choose it." : "Dark has its own theme. Tap Dark above to choose it."}
            </Text>
          </Section>
        </Cell>
        <Cell wide={6} medium={12}>
          <Section title="Your own colours" fill={false} style={{ gap: space.md }}>
            {small && open ? null : sample}
            <View>
              {PICKS.map((p) => (
                <View key={p.id} style={s.pick}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${p.label}, ${picks[p.id]}`}
                    aria-expanded={open === p.id}
                    onPress={() => setOpen(open === p.id ? null : p.id)}
                    style={({ pressed }) => [s.pickHead, pressed && { opacity: 0.7 }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[font.body, { fontWeight: "700" }]}>{p.label}</Text>
                      <Text style={font.small}>{p.hint}</Text>
                    </View>
                    <View style={[s.dot, { backgroundColor: picks[p.id] }]} />
                    <Text style={s.code}>{picks[p.id]}</Text>
                    <Icon name={open === p.id ? "chevron-up" : "chevron-down"} size={18} color={colors.textMuted} />
                  </Pressable>
                  {open === p.id ? (
                    <View style={{ paddingBottom: space.lg, gap: space.md }}>
                      {small ? sample : null}
                      <ColorPicker
                        label={p.label}
                        value={picks[p.id]}
                        swatches={SWATCHES[scheme][p.id]}
                        // Read again here: two quick moves can come before the page is drawn.
                        onChange={(hex) => useDrafts.setState((st) => ({ [scheme]: { ...(st[scheme] ?? saved), [p.id]: hex } }))}
                      />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
            <Button variant="primary" label={draft ? "Save my colours" : "Change a colour to save"} disabled={!draft} onPress={() => draft && wear(draft)} />
            {draft ? <Button variant="ghost" label="Undo changes" onPress={() => useDrafts.setState({ [scheme]: undefined })} /> : null}
            {!draft && look !== "inko" ? <Button variant="ghost" label="Reset to Inko" onPress={() => wear("inko")} /> : null}
          </Section>
        </Cell>
      </Grid>
    </Screen>
  );
}

/** Says which colours Inko changed so that they can be read. */
function explain(adjusted: PickName[], scheme: Scheme): string {
  const parts = [
    adjusted.includes("bg") && `A ${scheme} theme needs a ${scheme} background, so Inko made yours ${scheme === "dark" ? "darker" : "lighter"}.`,
    adjusted.includes("text") && `Your text was hard to read, so Inko made it ${scheme === "dark" ? "lighter" : "darker"}.`,
    adjusted.includes("accent") && `Your accent was hard to see, so Inko made it ${scheme === "dark" ? "lighter" : "darker"}.`,
  ];
  return parts.filter(Boolean).join(" ");
}

function ThemeTile({ name, theme, on, onPress }: { name: string; theme: BuiltTheme; on: boolean; onPress: () => void }) {
  const c = theme.colors;
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={name} aria-checked={on} onPress={onPress} style={({ pressed }) => [s.tile, pressed && { opacity: 0.75 }]}>
      <View style={[s.picture, { backgroundColor: c.bg, borderColor: on ? colors.accent : colors.border }]}>
        <View style={[s.line, { width: "60%", backgroundColor: c.text }]} />
        <View style={[s.line, { width: "40%", backgroundColor: c.textMuted }]} />
        <View style={[s.pill, { backgroundColor: c.accent }]} />
      </View>
      <View style={s.tileName}>
        {on ? <Icon name="checkmark" size={16} color={colors.accent} /> : null}
        <Text style={[font.small, on && { color: colors.text, fontWeight: "700" }]} numberOfLines={1}>
          {name}
        </Text>
      </View>
    </Pressable>
  );
}

/** A piece of a workout in colours that aren't in use yet, so it takes them from `theme` and not from theme.ts. */
function Sample({ theme, short }: { theme: BuiltTheme; /** Leaves out the finished set. */ short: boolean }) {
  const c = theme.colors;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Sample of a workout in these colours" style={[s.sample, { backgroundColor: c.bg, borderColor: c.border }]}>
      <Text style={{ color: c.text, fontSize: 17, fontWeight: "700" }}>Bench press</Text>
      <Text style={{ color: c.textMuted, fontSize: 13 }}>Set 2 of 3 · last time 60 kg × 8</Text>
      {short ? null : (
        <View style={[s.set, { backgroundColor: c.card }]}>
          <Text style={[s.setText, { color: c.textMuted }]}>60 kg · 8 reps</Text>
          <View style={[s.tick, { backgroundColor: c.success }]}>
            <Icon name="checkmark" size={16} color={c.onSuccess} />
          </View>
        </View>
      )}
      <View style={[s.set, { backgroundColor: c.cardRaised }]}>
        <Text style={[s.setText, { color: c.text, fontSize: 20 }]}>62.5 kg · 8 reps</Text>
        <View style={[s.tick, { backgroundColor: c.accent }]}>
          <Icon name="checkmark" size={16} color={c.onAccent} />
        </View>
      </View>
      <View style={[s.main, { backgroundColor: c.accent }]}>
        <Text style={{ color: c.onAccent, fontSize: 15, fontWeight: "700" }}>Next exercise</Text>
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  row: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  tiles: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  tile: { flexGrow: 1, flexBasis: "28%", maxWidth: "31.5%", gap: space.xs },
  picture: { height: 84, padding: space.md, gap: 6, borderRadius: radius.md, borderWidth: 2 },
  line: { height: 6, borderRadius: 3 },
  pill: { height: 16, marginTop: "auto", borderRadius: 8 },
  tileName: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 20 },
  sample: { padding: space.lg, gap: space.sm, borderRadius: radius.md, borderWidth: 1 },
  set: { flexDirection: "row", alignItems: "center", minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md },
  setText: { flex: 1, fontSize: 15, fontWeight: "700", fontVariant: ["tabular-nums"] },
  tick: { width: 30, height: 30, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  main: { minHeight: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  note: { flexDirection: "row", gap: space.sm },
  pick: { borderBottomWidth: 1, borderBottomColor: colors.border },
  pickHead: { flexDirection: "row", alignItems: "center", gap: space.sm, minHeight: 60, paddingVertical: space.sm },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: colors.textFaint },
  code: { color: colors.text, fontSize: 14, fontWeight: "600", fontVariant: ["tabular-nums"] },
}));
