/**
 * The top of Home, with the opening from the Inko video: the ball drops on the
 * barbell, bounces, and becomes the dot on the "i". Then "inko" moves to the top
 * left corner as the page's title, and the picture closes. It takes 2.3 seconds,
 * once each time the app starts, and the buttons below work the whole time. With
 * less motion turned on in the phone, only the title shows.
 *
 * The picture (assets/gym.jpg) is a frame from the video. It's dark in both themes.
 */
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Image, Platform, Pressable, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from "react-native-svg";
import { useReducedMotion } from "../lib/platform";
import { colors, radius, scene, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon } from "./ui";

/** Height of the scene, and where the top of the bar is in the picture. */
const SHAPE = 0.62;
const BAR = 0.625;

const LETTERS = 68;
const LINE = 82;
/** From the top of the text to the foot of the letters, and to the middle of the dot. */
const FOOT = 67;
const DOT_Y = 12;
/** Small enough to leave a clear space above the stem, which starts at 29. */
const BALL = 16;
/** Space between the letters and the bar. */
const GAP = 20;

const DURATION_MS = 2300;
/** When the ball hits the bar, hits it again and lands on the "i", and when the name moves, from 0 to 1. */
const HIT_1 = 0.18;
const HIT_2 = 0.36;
const LAND = 0.57;
const LEAVE = 0.72;

/** The title row, and the name's size in it compared with its size in the scene. */
const HEADER = 44;
const HEADER_GAP = 8;
const SMALL = 0.42;

const STEPS = Array.from({ length: 81 }, (_, i) => i / 80);
const between = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/** The ball's height at time t, compared with the dot. `drop` is how far down the bar is. */
function ballY(t: number, drop: number): number {
  if (t < HIT_1) return -100 + (100 + drop) * between(t, 0, HIT_1) ** 2;
  if (t < HIT_2) return drop - 4 * 40 * between(t, HIT_1, HIT_2) * (1 - between(t, HIT_1, HIT_2));
  const p = between(t, HIT_2, LAND);
  return drop * (1 - p) - 4 * 30 * p * (1 - p);
}

/** The bar gives a little each time the ball hits it. */
function shake(t: number): number {
  const since = (t >= HIT_2 ? t - HIT_2 : t - HIT_1) * 1.5;
  return t < HIT_1 ? 0 : 3 * Math.exp(-since * 16) * Math.cos(since * 45);
}

let played = false;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

type Props =
  | { stay?: false; onPressName: () => void; right: ReactNode }
  | { /** The picture stays open with "inko" on the bar, for the website's Home. */ stay: true; onPressName?: undefined; right?: undefined };

export function InkoIntro({ stay = false, onPressName, right }: Props) {
  // Home can hold two of these at once. A shared id would let the hidden one's
  // gradient paint this ball, which then draws with no colour.
  const ballId = `ball${useId().replace(/\W/g, "")}`;
  const calm = useReducedMotion();
  /** Where the opening ends. */
  const end = stay ? LEAVE : 1;
  const time = useRef(new Animated.Value(played ? end : 0)).current;
  const [width, setWidth] = useState(0);
  const [wordWidth, setWordWidth] = useState(0);
  const [letterWidth, setLetterWidth] = useState(0);
  const ready = width > 0 && wordWidth > 0 && letterWidth > 0;

  /** The picture's share of its full height. Height can't use the native driver, so it has its own value. */
  const room = useRef(new Animated.Value(played && !stay ? 0 : 1)).current;
  const [open, setOpen] = useState(stay || !played);

  useEffect(() => {
    if (calm === null || !ready || played) return;
    played = true;
    if (calm) {
      time.setValue(end);
      setOpen(stay);
      return;
    }
    const fall = Animated.timing(time, { toValue: end, duration: DURATION_MS * end, easing: Easing.linear, useNativeDriver: Platform.OS !== "web" });
    if (stay) return fall.start();
    Animated.parallel([
      fall,
      Animated.timing(room, {
        toValue: 0,
        delay: DURATION_MS * LEAVE,
        duration: DURATION_MS * (1 - LEAVE),
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: false,
      }),
    ]).start(() => setOpen(false));
  }, [calm, end, ready, room, stay, time]);

  const top = (stay ? 0 : HEADER + HEADER_GAP) + width * SHAPE * BAR - GAP - FOOT;
  const small = wordWidth * SMALL;
  const moves = useMemo(() => {
    const follow = (f: (t: number) => number) => time.interpolate({ inputRange: STEPS, outputRange: STEPS.map(f) });
    const drop = FOOT + GAP - BALL / 2 - DOT_Y;
    // From the middle of the "i" to the middle of the word.
    const offset = (wordWidth - letterWidth) / 2;
    const away = (t: number) => ease(between(t, LEAVE, 1));
    return {
      picture: { transform: [{ scale: 1.04 }, { translateY: follow(shake) }] },
      name: {
        transform: [
          { translateX: follow((t) => away(t) * ((wordWidth * SMALL) / 2 - width / 2)) },
          { translateY: follow((t) => away(t) * (HEADER / 2 - (top + LINE / 2))) },
          { scale: follow((t) => 1 - away(t) * (1 - SMALL)) },
        ],
      },
      word: {
        opacity: follow((t) => between(t, HIT_2, LAND - 0.08)),
        transform: [{ translateY: follow((t) => 22 * (1 - between(t, HIT_2, LAND)) ** 2) }],
      },
      ball: {
        transform: [{ translateX: follow((t) => offset * (1 - between(t, HIT_2, LAND))) }, { translateY: follow((t) => ballY(t, drop)) }],
      },
      arrow: { opacity: follow((t) => between(t, 0.92, 1)) },
      // White on the dark picture, then the page's own text colour.
      onPicture: { opacity: follow((t) => 1 - between(t, 0.78, 0.9)) },
      onPage: { opacity: follow((t) => between(t, 0.78, 0.9)) },
    };
  }, [time, width, wordWidth, letterWidth, top]);

  const letters = (text: string) => (
    <Animated.View style={moves.word}>
      <Animated.View style={moves.onPicture}>
        <Text brand style={s.letters}>{text}</Text>
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, moves.onPage]}>
        <Text brand style={[s.letters, { color: colors.text }]}>{text}</Text>
      </Animated.View>
    </Animated.View>
  );

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {stay ? null : (
        <View style={s.header}>
          <Pressable onPress={onPressName} accessibilityRole="button" accessibilityLabel="Inko home. Switch view" style={[s.title, { width: small + 26 }]}>
            <Animated.View style={moves.arrow}>
              <Icon name="chevron-down" size={16} color={colors.textMuted} />
            </Animated.View>
          </Pressable>
          {right}
        </View>
      )}

      {open ? (
        <Animated.View
          aria-hidden
          style={[s.scene, { opacity: room, height: width ? Animated.multiply(room, width * SHAPE) : undefined }, !width && { aspectRatio: 1 / SHAPE }]}
        >
          <Animated.View style={[{ width: "100%", height: width * SHAPE }, moves.picture]}>
            <Image source={require("../../assets/gym.jpg")} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
          </Animated.View>
          {stay ? <Edges width={width} /> : null}
        </Animated.View>
      ) : null}

      <View aria-hidden pointerEvents="none" style={[s.layer, { top }, !ready && { opacity: 0 }]}>
        <Animated.View style={[s.name, moves.name]} onLayout={(e) => setWordWidth(e.nativeEvent.layout.width)}>
          <View onLayout={(e) => setLetterWidth(e.nativeEvent.layout.width)} style={{ alignItems: "center" }}>
            {letters("ı")}
            <Animated.View style={[s.ball, moves.ball]}>
              <Svg width={BALL} height={BALL} viewBox="0 0 20 20">
                <Defs>
                  <RadialGradient id={ballId} cx="35%" cy="30%" r="75%">
                    <Stop offset="0" stopColor={scene.shine} />
                    <Stop offset="0.5" stopColor={scene.ball} />
                    <Stop offset="1" stopColor={scene.shade} />
                  </RadialGradient>
                </Defs>
                <Circle cx={10} cy={10} r={10} fill={`url(#${ballId})`} />
              </Svg>
              {/* Ivory is too pale on a white page, so there it turns bronze. */}
              {colors.accent === scene.ball ? null : (
                <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: BALL / 2, backgroundColor: colors.accent }, moves.onPage]} />
              )}
            </Animated.View>
          </View>
          {letters("nko")}
        </Animated.View>
      </View>
    </View>
  );
}

/** Fades the picture's sides into the black card it lies on. */
function Edges({ width }: { width: number }) {
  const id = `intro${useId().replace(/\W/g, "")}`;
  const height = width * SHAPE;
  const edge = (id: string, x2: number, y2: number, from: number, to: number) => (
    <LinearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}>
      <Stop offset="0" stopColor={scene.bg} stopOpacity={from} />
      <Stop offset="1" stopColor={scene.bg} stopOpacity={to} />
    </LinearGradient>
  );
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        {edge(`${id}Left`, 1, 0, 1, 0)}
        {edge(`${id}Top`, 0, 1, 1, 0)}
        {edge(`${id}Foot`, 0, 1, 0, 1)}
      </Defs>
      <Rect x={-1} y={0} width={width * 0.12} height={height} fill={`url(#${id}Left)`} />
      <Rect x={0} y={-1} width={width} height={height * 0.2} fill={`url(#${id}Top)`} />
      <Rect x={0} y={height * 0.8} width={width} height={height * 0.2 + 1} fill={`url(#${id}Foot)`} />
    </Svg>
  );
}

const s = themedStyles(() => ({
  header: { height: HEADER, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: HEADER_GAP },
  title: { height: HEADER, alignItems: "flex-end", justifyContent: "center" },
  scene: { borderRadius: radius.lg, overflow: "hidden", backgroundColor: scene.bg },
  layer: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  name: { flexDirection: "row" },
  letters: { color: scene.text, fontSize: LETTERS, lineHeight: LINE, fontWeight: "800" },
  ball: { position: "absolute", top: DOT_Y - BALL / 2, width: BALL, height: BALL },
}));
