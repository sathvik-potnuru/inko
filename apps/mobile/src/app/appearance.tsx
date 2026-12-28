/**
 * Appearance: light or dark, a theme, your own colours, and the font.
 *
 * A new theme redraws every screen, which is too slow to do while a finger is
 * dragging. So a colour shows in a small sample in its own panel, and the app
 * changes when the panel closes.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, useColorScheme, View } from "react-native";
import { BackHeader } from "../components/BackHeader";
import { ColorPicker } from "../components/ColorPicker";
import { loadFont } from "../components/fonts";
import { MenuItem, PillMenu } from "../components/PillMenu";
import { Text } from "../components/Text";
import { Button, Icon, Screen } from "../components/ui";
import { useLayout } from "../lib/layout";
import { FONT_SIZES, FONT_STYLES, FONTS, INKO_LETTERING, sized, type FontId, type Lettering } from "../lib/lettering";
import { buildTheme, lookName, presetsFor, SWATCHES, themeFor, type BuiltTheme, type Look, type PickName, type Scheme } from "../lib/themes";
import { useStore } from "../store";
import { colors, font, isDark, radius, space, themedStyles, type ThemeChoice } from "../theme";

const MODES: { id: ThemeChoice; label: string }[] = [
  { id: "auto", label: "Auto" },
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

const PICKS: { id: PickName; label: string; hint: string }[] = [
  { id: "accent", label: "Accent", hint: "The main button and the current set" },
  { id: "bg", label: "Background", hint: "The colour behind everything" },
  { id: "text", label: "Text", hint: "Words and numbers" },
];

/** Where the page was scrolled to when a change drew it again, so it doesn't jump to the top. */
let returnTo = 0;

export default function AppearancePage() {
  const choice = useStore((st) => st.theme);
  const looks = useStore((st) => st.looks);
  const lettering = useStore((st) => st.lettering);
  const phone = useColorScheme() === "light" ? "light" : "dark";
  const scheme: Scheme = isDark() ? "dark" : "light";
  const look = looks[scheme];
  const own = looks.own?.[scheme];
  const layout = useLayout();
  const small = layout === "app" || layout === "narrow";

  const [startAt] = useState(() => {
    const y = returnTo;
    returnTo = 0;
    return y;
  });
  const scrolled = useRef(startAt);
  const change = (patch: Partial<Parameters<typeof useStore.setState>[0]>) => {
    returnTo = scrolled.current;
    useStore.setState(patch);
  };

  const wear = (next: Look) => {
    const now = useStore.getState().looks;
    change({ looks: { ...now, [scheme]: next, ...(typeof next === "string" ? null : { own: { ...now.own, [scheme]: next } }) } });
  };
  const write = (patch: Partial<Lettering>) => change({ lettering: { ...useStore.getState().lettering, ...patch } });

  const current = themeFor(scheme, look);
  const changed = look !== "inko" || JSON.stringify(lettering) !== JSON.stringify(INKO_LETTERING);

  return (
    <Screen header={<BackHeader title="Appearance" hint="The colours and letters you see in Inko" home="/me" />} startAt={startAt} onScrollTo={(y) => (scrolled.current = y)}>
      <View style={s.page}>
        <Row title="Light or dark" hint={choice === "auto" ? `Follows this device, which is ${phone} now` : "Auto follows this device"} below={small}>
          <View style={s.modes} accessibilityRole="radiogroup">
            {MODES.map((m) => (
              <Mode key={m.id} label={m.label} on={choice === m.id} left={themeFor(m.id === "dark" ? "dark" : "light", looks[m.id === "dark" ? "dark" : "light"])} right={m.id === "auto" ? themeFor("dark", looks.dark) : null} onPress={() => change({ theme: m.id })} />
            ))}
          </View>
        </Row>

        <Text style={s.group} accessibilityRole="header">
          Colours for {scheme}
        </Text>
        <Row title="Theme" hint={`Start with one, then change its colours. ${scheme === "dark" ? "Light" : "Dark"} has its own.`}>
          <PillMenu label="Theme" value={lookName(look, scheme)} before={<Letters theme={current} />}>
            {(close) => (
              <View accessibilityRole="radiogroup">
                {presetsFor(scheme).map((p) => (
                  <MenuItem
                    key={p.id}
                    label={lookName(p.id, scheme)}
                    before={<Letters theme={themeFor(scheme, p.id)} />}
                    on={look === p.id}
                    onPress={() => {
                      close();
                      wear(p.id);
                    }}
                  />
                ))}
                {own ? (
                  <MenuItem
                    label="Your own"
                    before={<Letters theme={themeFor(scheme, own)} />}
                    on={typeof look !== "string"}
                    onPress={() => {
                      close();
                      wear(own);
                    }}
                  />
                ) : null}
              </View>
            )}
          </PillMenu>
        </Row>
        {PICKS.map((p) => (
          <Row key={p.id} title={p.label} hint={p.hint}>
            <ColorPill pick={p.id} label={p.label} scheme={scheme} theme={current} onChange={wear} />
          </Row>
        ))}

        <Text style={s.group} accessibilityRole="header">
          Letters
        </Text>
        <Row title="Font" hint="Hindi and Telugu always use Noto Sans">
          <FontPill value={lettering.font} onChange={(id) => write({ font: id })} />
        </Row>
        <Row title="Font style" hint="How heavy the letters are">
          <PillMenu label="Font style" value={FONT_STYLES.find((x) => x.id === lettering.style)!.name} width={220}>
            {(close) =>
              FONT_STYLES.map((x) => (
                <MenuItem
                  key={x.id}
                  label={x.name}
                  on={lettering.style === x.id}
                  onPress={() => {
                    close();
                    write({ style: x.id });
                  }}
                />
              ))
            }
          </PillMenu>
        </Row>
        <Row title="Font size" hint="For all words and numbers">
          <PillMenu label="Font size" value={FONT_SIZES.find((x) => x.id === lettering.size)!.name} width={220}>
            {(close) =>
              FONT_SIZES.map((x) => (
                <MenuItem
                  key={x.id}
                  label={`${x.name} · ${Math.round(x.scale * 100)}%`}
                  on={lettering.size === x.id}
                  onPress={() => {
                    close();
                    write({ size: x.id });
                  }}
                />
              ))
            }
          </PillMenu>
        </Row>
        {changed ? (
          <Button
            variant="ghost"
            label="Reset to Inko"
            style={{ alignSelf: "flex-start", marginTop: space.md, paddingHorizontal: 0 }}
            onPress={() => change({ looks: { ...useStore.getState().looks, [scheme]: "inko" }, lettering: INKO_LETTERING })}
          />
        ) : null}
      </View>
    </Screen>
  );
}

/** A setting: its name and what it does on the left, and the control on the right. */
function Row({ title, hint, below, children }: { title: string; hint: string; /** Puts a wide control under the words. */ below?: boolean; children: ReactNode }) {
  return (
    <View style={[s.row, below && { flexDirection: "column", alignItems: "stretch" }]}>
      <View style={!below && { flex: 1 }}>
        <Text style={s.title}>{title}</Text>
        <Text style={font.small}>{hint}</Text>
      </View>
      <View style={!below && { maxWidth: "58%" }}>{children}</View>
    </View>
  );
}

/** A tiny page in a mode's own colours. Auto shows half of each. */
function Mode({ label, on, left, right, onPress }: { label: string; on: boolean; left: BuiltTheme; right: BuiltTheme | null; onPress: () => void }) {
  const half = ({ colors: c }: BuiltTheme) => (
    <View style={[s.half, { backgroundColor: c.bg }]}>
      <View style={[s.line, { width: "70%", backgroundColor: c.text }]} />
      <View style={[s.line, { width: "45%", backgroundColor: c.textMuted }]} />
      <View style={[s.button, { backgroundColor: c.accent }]} />
    </View>
  );
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} aria-checked={on} onPress={onPress} style={({ pressed }) => [s.mode, pressed && { opacity: 0.75 }]}>
      <View style={[s.picture, { borderColor: on ? colors.accent : colors.border }]}>
        {half(left)}
        {right ? half(right) : null}
      </View>
      <View style={s.modeName}>
        {on ? <Icon name="checkmark" size={14} color={colors.accent} /> : null}
        <Text style={[font.small, on && { color: colors.text, fontWeight: "700" }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

/** "Aa" in a theme's three colours. */
function Letters({ theme: { colors: c } }: { theme: BuiltTheme }) {
  return (
    <View style={[s.letters, { backgroundColor: c.bg, borderColor: colors.border }]} aria-hidden>
      <Text style={{ color: c.accent, fontSize: 13, lineHeight: 17, fontWeight: "800" }}>A</Text>
      <Text style={{ color: c.text, fontSize: 13, lineHeight: 17, fontWeight: "700" }}>a</Text>
    </View>
  );
}

/** One of the three colours. What it shows is always the colour in use, also when Inko had to change the one picked. */
function ColorPill({ pick, label, scheme, theme, onChange }: { pick: PickName; label: string; scheme: Scheme; theme: BuiltTheme; onChange: (look: Look) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const size = useStore((st) => st.lettering.size);
  const { bg, text, accent } = theme.colors;
  const used = { bg, text, accent };
  const built = draft ? buildTheme(scheme, { ...used, [pick]: draft }) : theme;
  return (
    <PillMenu
      label={label}
      value={used[pick]}
      before={<View style={[s.dot, { backgroundColor: used[pick] }]} />}
      onClose={() => {
        setDraft(null);
        // The colours as they can be read, so the codes on this page are never untrue.
        const next = { bg: built.colors.bg, text: built.colors.text, accent: built.colors.accent };
        if (draft && JSON.stringify(next) !== JSON.stringify(used)) onChange(next);
      }}
    >
      {() => (
        <View style={{ gap: space.md, padding: space.xs }}>
          <ColorPicker label={label} value={draft ?? used[pick]} swatches={SWATCHES[scheme][pick]} onChange={setDraft} />
          <Sample theme={built} />
          {/* These two always take the same room. If they came and went, the panel would move under a finger that's dragging. */}
          <View style={[s.note, { minHeight: 3 * sized(18, size) }]} accessibilityLiveRegion="polite">
            <Icon name="information-circle-outline" size={18} color={colors.textMuted} />
            <Text style={[font.small, { flex: 1 }]}>{explain(built, draft ? pick : null, scheme)}</Text>
          </View>
          <Button small variant="outline" label="Undo" disabled={!draft} style={{ minHeight: 44 }} onPress={() => setDraft(null)} />
        </View>
      )}
    </PillMenu>
  );
}

/** What will happen when the panel closes, and which colours Inko has to change so that they can be read. */
function explain({ adjusted, colors: c }: BuiltTheme, picked: PickName | null, scheme: Scheme): string {
  if (!picked || adjusted.length === 0) return "The whole app changes when you close this.";
  const others = adjusted.filter((name) => name !== picked).map((name) => `${name === "bg" ? "background" : name} ${c[name]}`);
  const also = others.length > 0 ? `So it can be read, Inko will also use ${others.join(" and ")}.` : "";
  if (!adjusted.includes(picked)) return also;
  const why = picked === "bg" ? `The ${scheme} theme needs a ${scheme} background.` : "That's too hard to see here.";
  return `${why} Inko will use ${c[picked]}. ${also}`.trim();
}

function FontPill({ value, onChange }: { value: FontId; onChange: (id: FontId) => void }) {
  /** Fonts whose files are here, so each name can be drawn in its own letters. */
  const [here, setHere] = useState<FontId[]>([value]);
  const [failed, setFailed] = useState<FontId | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  return (
    <PillMenu
      label="Font"
      value={FONTS.find((f) => f.id === value)!.name}
      onOpen={() => {
        setFailed(null);
        for (const f of FONTS) void loadFont(f.id).then((ok) => ok && alive.current && setHere((now) => (now.includes(f.id) ? now : [...now, f.id])));
      }}
    >
      {(close) => (
        <View accessibilityRole="radiogroup">
          {FONTS.map((f) => (
            <MenuItem
              key={f.id}
              label={f.name}
              hint={failed === f.id ? "Couldn't load this font. Check your internet." : f.hint}
              on={value === f.id}
              onPress={() => {
                void loadFont(f.id).then((ok) => {
                  if (!alive.current) return;
                  if (!ok) return setFailed(f.id);
                  close();
                  onChange(f.id);
                });
              }}
            >
              <Text font={here.includes(f.id) ? f.id : undefined} style={{ color: colors.text, fontSize: 17, fontWeight: "600" }}>
                {f.name}
              </Text>
            </MenuItem>
          ))}
        </View>
      )}
    </PillMenu>
  );
}

/** A piece of a workout in colours that aren't in use yet, so it takes them from `theme` and not from theme.ts. */
function Sample({ theme: { colors: c } }: { theme: BuiltTheme }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Sample of a workout in these colours" style={[s.sample, { backgroundColor: c.bg, borderColor: c.border }]}>
      <View style={[s.set, { backgroundColor: c.card }]}>
        <Text style={{ flex: 1, color: c.text, fontSize: 16, fontWeight: "700" }}>60 kg · 8 reps</Text>
        <View style={[s.tick, { backgroundColor: c.success }]}>
          <Icon name="checkmark" size={16} color={c.onSuccess} />
        </View>
      </View>
      <View style={[s.main, { backgroundColor: c.accent }]}>
        <Text style={{ color: c.onAccent, fontSize: 14, fontWeight: "700" }}>Next exercise</Text>
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  page: { width: "100%", maxWidth: 860, alignSelf: "center" },
  group: { marginTop: 28, marginBottom: space.xs, color: colors.text, fontSize: 17, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 76, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  title: { color: colors.text, fontSize: 16, fontWeight: "600" },
  modes: { flexDirection: "row", gap: space.md },
  mode: { flexGrow: 1, flexBasis: 84, maxWidth: 130, gap: space.xs },
  picture: { height: 72, flexDirection: "row", borderRadius: radius.md, borderWidth: 2, overflow: "hidden" },
  half: { flex: 1, padding: 10, gap: 5 },
  line: { height: 5, borderRadius: 3 },
  button: { height: 12, marginTop: "auto", borderRadius: 6 },
  modeName: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, minHeight: 20 },
  letters: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center" },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: colors.textFaint },
  sample: { padding: space.sm, gap: space.sm, borderRadius: radius.md, borderWidth: 1 },
  set: { flexDirection: "row", alignItems: "center", minHeight: 42, paddingHorizontal: space.md, borderRadius: radius.sm },
  tick: { width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  main: { minHeight: 38, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  note: { flexDirection: "row", gap: space.sm },
}));
