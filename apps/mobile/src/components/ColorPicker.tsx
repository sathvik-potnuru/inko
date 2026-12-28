/**
 * Picks one colour: tap a swatch, move three sliders, or type its code.
 *
 * We draw our own because a browser has a colour picker and a phone doesn't, and
 * a library would add native code for three small sliders. The sliders are hue,
 * strength and brightness, because "a bit darker" is one slider there and three
 * with red, green and blue.
 */
import { useId, useState } from "react";
import { Platform, Pressable, View, type GestureResponderEvent } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { fromHsv, inkOn, parseHex, toHsv, type Hsv } from "../lib/themes";
import { colors, font, radius, space, themedStyles } from "../theme";
import { Text, TextInput } from "./Text";
import { Icon } from "./ui";

const KNOB = 28;

/**
 * @param value the colour now, as #RRGGBB
 * @param swatches colours to tap
 * @param onChange called with #RRGGBB on every change, also while a slider moves
 */
export function ColorPicker({ label, value, swatches, onChange }: { label: string; value: string; swatches: readonly string[]; onChange: (hex: string) => void }) {
  // Grey has no hue and black has no strength, so reading the sliders back from
  // the hex would make them jump. They keep their own place, until the colour is
  // changed some other way.
  const [sliders, setSliders] = useState<Hsv>(() => toHsv(value));
  const hsv = fromHsv(sliders) === value ? sliders : toHsv(value);
  const move = (part: Partial<Hsv>) => {
    const next = { ...hsv, ...part };
    setSliders(next);
    onChange(fromHsv(next));
  };
  const hues = [0, 60, 120, 180, 240, 300, 360].map((h) => fromHsv({ h, s: 1, v: 1 }));

  return (
    <View style={{ gap: space.md }}>
      <View style={s.swatches}>
        {swatches.map((hex) => (
          <Pressable key={hex} accessibilityRole="button" accessibilityLabel={`${label} ${hex}`} aria-pressed={hex === value} onPress={() => onChange(hex)} style={s.touch}>
            <View style={[s.swatch, { backgroundColor: hex }]}>{hex === value ? <Icon name="checkmark" size={18} color={inkOn(hex)} /> : null}</View>
          </Pressable>
        ))}
      </View>
      <Slider label="Colour" value={hsv.h / 360} stops={hues} onChange={(n) => move({ h: n * 360 })} />
      <Slider label="Strength" value={hsv.s} stops={[fromHsv({ ...hsv, s: 0 }), fromHsv({ ...hsv, s: 1 })]} onChange={(n) => move({ s: n })} />
      <Slider label="Brightness" value={hsv.v} stops={[fromHsv({ ...hsv, v: 0 }), fromHsv({ ...hsv, v: 1 })]} onChange={(n) => move({ v: n })} />
      <HexBox label={label} value={value} onChange={onChange} />
    </View>
  );
}

/** A bar to drag or tap. Arrow keys move it too, and screen readers can go up and down. */
function Slider({ label, value, stops, onChange }: { label: string; /** 0 to 1. */ value: number; stops: string[]; onChange: (value: number) => void }) {
  const id = `s${useId().replace(/\W/g, "")}`;
  const [width, setWidth] = useState(0);
  const room = Math.max(1, width - KNOB);
  const set = (n: number) => onChange(Math.min(1, Math.max(0, n)));
  // The bar's children ignore touches, so locationX is always measured from the bar.
  const drag = (e: GestureResponderEvent) => set((e.nativeEvent.locationX - KNOB / 2) / room);
  const keys = {
    onKeyDown: (e: { nativeEvent: unknown; preventDefault: () => void }) => {
      const by = { ArrowRight: 0.02, ArrowUp: 0.02, ArrowLeft: -0.02, ArrowDown: -0.02 }[(e.nativeEvent as { key: string }).key];
      if (!by) return;
      e.preventDefault();
      set(value + by);
    },
  };

  return (
    <View style={{ gap: 2 }}>
      <Text style={font.small}>{label}</Text>
      <View
        accessible
        tabIndex={0}
        role="slider"
        accessibilityLabel={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(value * 100)}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === "increment" ? 0.05 : -0.05))}
        {...(Platform.OS === "web" ? keys : null)}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        // Keeps the page from scrolling away while a finger is on the bar.
        onResponderTerminationRequest={() => false}
        onResponderGrant={drag}
        onResponderMove={drag}
        style={s.slider}
      >
        <View pointerEvents="none" style={s.bar}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                {stops.map((c, i) => (
                  <Stop key={i} offset={i / (stops.length - 1)} stopColor={c} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id})`} />
          </Svg>
        </View>
        <View pointerEvents="none" style={[s.knob, { left: value * room }]} />
      </View>
    </View>
  );
}

/** The colour's code. It's used as soon as it's complete, and half-typed codes change nothing. */
function HexBox({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const wrong = typed !== null && parseHex(typed) === null;
  return (
    <View style={{ gap: space.xs }}>
      <Text style={font.small}>Colour code</Text>
      <TextInput
        accessibilityLabel={`${label} colour code`}
        value={typed ?? value}
        onFocus={() => setTyped(value)}
        onBlur={() => setTyped(null)}
        onChangeText={(text) => {
          setTyped(text);
          // Three letters are also a colour, but someone typing six passes through them.
          const hex = text.replace("#", "").trim().length === 6 ? parseHex(text) : null;
          if (hex) onChange(hex);
        }}
        onSubmitEditing={() => {
          const hex = parseHex(typed ?? "");
          if (hex) {
            onChange(hex);
            setTyped(hex);
          }
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={7}
        placeholder="#F2E2C0"
        placeholderTextColor={colors.textFaint}
        style={s.input}
      />
      {wrong ? <Text style={font.small}>A code has 6 characters: numbers and the letters A to F.</Text> : null}
    </View>
  );
}

const s = themedStyles(() => ({
  swatches: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -4 },
  touch: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.textFaint, alignItems: "center", justifyContent: "center" },
  slider: { height: 44, justifyContent: "center", cursor: "pointer", ...(Platform.OS === "web" ? ({ touchAction: "none", userSelect: "none" } as object) : null) },
  bar: { height: 16, borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: colors.border },
  knob: { position: "absolute", width: KNOB, height: KNOB, borderRadius: KNOB / 2, borderWidth: 3, borderColor: colors.text, backgroundColor: colors.bg },
  input: { minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: colors.cardRaised, color: colors.text, fontSize: 16 },
}));
