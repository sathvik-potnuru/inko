/**
 * Picks one colour: drag in the square, choose the hue below it, tap a swatch or
 * type a code.
 *
 * We draw our own because a browser has a colour picker and a phone doesn't, and
 * a library would add native code for one square and one bar. Across the square
 * is strength and down it is darkness, for the hue in the bar.
 */
import { useId, useState, type ReactNode } from "react";
import { Platform, Pressable, View, type GestureResponderEvent } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { fromHsv, inkOn, parseHex, toHsv, type Hsv } from "../lib/themes";
import { colors, font, radius, scene, space, themedStyles } from "../theme";
import { Text, TextInput } from "./Text";
import { Icon } from "./ui";

const KNOB = 26;
const SQUARE = 170;
const BAR = 26;
const HUES = [0, 60, 120, 180, 240, 300, 360].map((h) => fromHsv({ h, s: 1, v: 1 }));

const within = (n: number) => Math.min(1, Math.max(0, n));

/**
 * @param value the colour now, as #RRGGBB
 * @param swatches colours to tap
 * @param onChange called with #RRGGBB on every change, also while dragging
 */
export function ColorPicker({ label, value, swatches, onChange }: { label: string; value: string; swatches: readonly string[]; onChange: (hex: string) => void }) {
  // Grey has no hue and black has no strength, so reading the place back from the
  // hex would make the knobs jump. They keep their own place, until the colour is
  // changed some other way.
  const [place, setPlace] = useState<Hsv>(() => toHsv(value));
  const hsv = fromHsv(place) === value ? place : toHsv(value);
  const move = (part: Partial<Hsv>) => {
    const next = { ...hsv, ...part };
    setPlace(next);
    onChange(fromHsv(next));
  };
  const id = `c${useId().replace(/\W/g, "")}`;
  const hue = fromHsv({ h: hsv.h, s: 1, v: 1 });

  return (
    <View style={{ gap: space.md }}>
      <View style={s.joined}>
        <Drag
          label={`${label}, strength and brightness`}
          said={`Strength ${Math.round(hsv.s * 100)}, brightness ${Math.round(hsv.v * 100)}`}
          x={hsv.s}
          y={1 - hsv.v}
          height={SQUARE}
          color={value}
          onMove={(x, y) => move({ s: x, v: 1 - y })}
        >
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={`${id}s`} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#FFFFFF" />
                <Stop offset="1" stopColor={hue} />
              </LinearGradient>
              <LinearGradient id={`${id}v`} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#000000" stopOpacity={0} />
                <Stop offset="1" stopColor="#000000" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id}s)`} />
            <Rect width="100%" height="100%" fill={`url(#${id}v)`} />
          </Svg>
        </Drag>
        <Drag label={`${label}, hue`} said={`${Math.round(hsv.h)} degrees`} x={hsv.h / 360} height={BAR} color={hue} onMove={(x) => move({ h: x * 360 })}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={`${id}h`} x1="0" y1="0" x2="1" y2="0">
                {HUES.map((c, i) => (
                  <Stop key={i} offset={i / (HUES.length - 1)} stopColor={c} />
                ))}
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id}h)`} />
          </Svg>
        </Drag>
      </View>
      <View style={s.swatches}>
        {swatches.map((hex) => (
          <Pressable key={hex} accessibilityRole="button" accessibilityLabel={`${label} ${hex}`} aria-pressed={hex === value} onPress={() => onChange(hex)} style={s.touch}>
            <View style={[s.swatch, { backgroundColor: hex }]}>{hex === value ? <Icon name="checkmark" size={16} color={inkOn(hex)} /> : null}</View>
          </Pressable>
        ))}
      </View>
      <HexBox label={label} value={value} onChange={onChange} />
    </View>
  );
}

/**
 * An area with a knob to drag. Arrow keys move it, and screen readers can go up and down.
 *
 * @param y leave out for a bar that only goes sideways
 */
function Drag({ label, said, x, y, height, color, onMove, children }: { label: string; said: string; /** 0 to 1. */ x: number; y?: number; height: number; color: string; onMove: (x: number, y: number) => void; children: ReactNode }) {
  const [width, setWidth] = useState(0);
  const go = (nx: number, ny = y ?? 0) => onMove(within(nx), within(ny));
  // What's drawn inside ignores touches, so the place is always measured from this area.
  const drag = (e: GestureResponderEvent) => width > 0 && go(e.nativeEvent.locationX / width, e.nativeEvent.locationY / height);
  const keys = {
    onKeyDown: (e: { nativeEvent: unknown; preventDefault: () => void }) => {
      const by = { ArrowRight: [0.02, 0], ArrowLeft: [-0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[(e.nativeEvent as { key: string }).key];
      if (!by) return;
      e.preventDefault();
      if (y === undefined) go(x + by[0]! - by[1]!);
      else go(x + by[0]!, y + by[1]!);
    },
  };
  const knob = Math.min(KNOB, height);

  return (
    <View
      accessible
      tabIndex={0}
      role="slider"
      accessibilityLabel={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round((y === undefined ? x : 1 - y) * 100)}
      aria-valuetext={said}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => {
        const by = e.nativeEvent.actionName === "increment" ? 0.05 : -0.05;
        if (y === undefined) go(x + by);
        else go(x, y - by);
      }}
      {...(Platform.OS === "web" ? keys : null)}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      // Keeps the panel from scrolling away under the finger.
      onResponderTerminationRequest={() => false}
      onResponderGrant={drag}
      onResponderMove={drag}
      style={[s.area, { height }]}
    >
      <View pointerEvents="none" style={{ flex: 1 }}>
        {children}
      </View>
      <View
        pointerEvents="none"
        style={[
          s.knob,
          {
            width: knob,
            height: knob,
            borderRadius: knob / 2,
            backgroundColor: color,
            // Kept inside the area, so it's never cut off at an edge.
            left: Math.min(Math.max(0, x * width - knob / 2), Math.max(0, width - knob)),
            top: y === undefined ? (height - knob) / 2 : Math.min(Math.max(0, y * height - knob / 2), height - knob),
          },
        ]}
      />
    </View>
  );
}

/** The colour's code. It's used as soon as it's complete, and half-typed codes change nothing. */
function HexBox({ label, value, onChange }: { label: string; value: string; onChange: (hex: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const wrong = typed !== null && parseHex(typed) === null;
  return (
    <View style={{ gap: space.xs }}>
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
  joined: { borderRadius: radius.md, overflow: "hidden" },
  area: { cursor: "pointer", ...(Platform.OS === "web" ? ({ touchAction: "none", userSelect: "none" } as object) : null) },
  // White with a dark edge, so it shows on every colour in the square.
  knob: { position: "absolute", borderWidth: 3, borderColor: scene.shine, boxShadow: "0px 0px 0px 1px rgba(0, 0, 0, 0.45)" },
  swatches: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center" },
  touch: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.textFaint, alignItems: "center", justifyContent: "center" },
  input: { minHeight: 44, paddingHorizontal: space.md, borderRadius: radius.sm, backgroundColor: colors.cardRaised, color: colors.text, fontSize: 16, textAlign: "center" },
}));
