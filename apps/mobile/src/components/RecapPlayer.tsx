/**
 * The story of a day or week, one short scene after another, drawn as SVG in the
 * same dark gym in both themes. Everything on it is counted from the person's own log.
 */
import { useIsFocused } from "expo-router";
import { useEffect, useId, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Platform, Pressable, View, type HostInstance } from "react-native";
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Polyline, Rect, Text as SvgText } from "react-native-svg";
import { useReducedMotion } from "../lib/platform";
import type { Recap, Scene } from "../lib/recap";
import { recordStory } from "../lib/recapVideo";
import { equipmentArt as art, radius, scene as ink, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon, type IconName } from "./ui";

const SCENE_MS = 4500;
/** The part of a scene that moves. The rest is for reading. */
const MOVE_MS = 1700;
const FONT = Platform.OS === "web" ? "NotoSans_700Bold, sans-serif" : "NotoSans_700Bold";

const ease = (x: number) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;
/** Progress of one part among several that start one after another. */
const part = (p: number, i: number, n: number) => ease((p * (n + 1.5) - i) / 2.5);

export interface PlayerHandle {
  /** Plays this story from the start while recording it. It can have less in it than the one on screen. */
  record: (story: Recap) => Promise<File>;
}

export function RecapPlayer({ recap: given, ref }: { recap: Recap; ref?: Ref<PlayerHandle> }) {
  const calm = useReducedMotion();
  const focused = useIsFocused();
  const [at, setAt] = useState(0);
  const [ms, setMs] = useState(0);
  const [paused, setPaused] = useState(false);
  const [recording, setRecording] = useState(false);
  /** The one being recorded. */
  const [other, setOther] = useState<Recap | null>(null);
  const recap = other ?? given;
  const drawing = useRef<HostInstance>(null);
  const { scenes } = recap;
  const index = Math.min(at, scenes.length - 1);
  const scene = scenes[index]!;
  const over = index === scenes.length - 1 && ms >= SCENE_MS;
  const moving = focused && !paused && !over && (recording || calm === false);
  const live = useRef({ index, ms, over });
  live.current = { index, ms, over };

  // One clock for all scenes. It stops when the story is over, paused or out of sight.
  useEffect(() => {
    if (!moving) return;
    let frame = 0;
    let before: number | null = null;
    const tick = (now: number) => {
      // A tab that was hidden goes on where it was.
      const step = before === null ? 0 : Math.min(100, now - before);
      before = now;
      const next = live.current.ms + step;
      if (next >= SCENE_MS && live.current.index < scenes.length - 1) {
        setAt(live.current.index + 1);
        setMs(0);
      } else setMs(Math.min(next, SCENE_MS));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [moving, scenes.length]);

  const go = (to: number) => {
    setAt(Math.max(0, Math.min(scenes.length - 1, to)));
    setMs(0);
    setPaused(false);
  };
  // With less motion, each scene is a still picture and only the buttons change it.
  const p = calm && !recording ? 1 : ease(ms / MOVE_MS);
  const wordsOf = (s: Scene, q: number) => ({ when: recap.when, title: s.title, value: s.show(s.to * q), label: s.label, why: s.why });

  useImperativeHandle(ref, () => ({
    record: async (story) => {
      setOther(story);
      live.current = { index: 0, ms: 0, over: false };
      go(0);
      setRecording(true);
      try {
        return await recordStory(drawing.current, () => {
          const now = live.current;
          return now.over ? null : { ...wordsOf(story.scenes[Math.min(now.index, story.scenes.length - 1)]!, ease(now.ms / MOVE_MS)), when: story.when };
        });
      } finally {
        setRecording(false);
        setOther(null);
        go(0);
      }
    },
  }));

  const words = wordsOf(scene, p);
  return (
    <View style={s.stage}>
      <View style={s.bars} aria-hidden>
        {scenes.map((x, i) => (
          <View key={x.id} style={s.bar}>
            <View style={[s.fill, { width: `${i < index ? 100 : i > index ? 0 : calm && !recording ? 100 : (ms / SCENE_MS) * 100}%` }]} />
          </View>
        ))}
      </View>
      <View ref={drawing} style={{ width: "100%", aspectRatio: 1.6 }} aria-hidden>
        <Svg width="100%" height="100%" viewBox="0 0 320 200">
          <Drawing scene={scene} p={p} />
        </Svg>
      </View>
      {/* Read once with its last number, not on every step of counting. */}
      <View style={s.words} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${scene.title} ${scene.show(scene.to)} ${scene.label}. ${scene.why}`}>
        <Text style={s.title}>{words.title}</Text>
        <Text style={s.value} numberOfLines={1} adjustsFontSizeToFit>
          {words.value}
        </Text>
        <Text style={s.label}>{words.label}</Text>
        <Text style={s.why}>{words.why}</Text>
      </View>
      <View style={[s.controls, recording && { opacity: 0.3 }]} pointerEvents={recording ? "none" : "auto"}>
        <Control icon="chevron-back" label="Previous scene" off={index === 0} onPress={() => go(index - 1)} />
        {over ? (
          <Control icon="refresh" label="Play again" onPress={() => go(0)} />
        ) : calm ? null : (
          <Control icon={paused ? "play" : "pause"} label={paused ? "Play" : "Pause"} onPress={() => setPaused(!paused)} />
        )}
        <Control icon="chevron-forward" label="Next scene" off={index === scenes.length - 1} onPress={() => go(index + 1)} />
      </View>
    </View>
  );
}

function Control({ icon, label, off, onPress }: { icon: IconName; label: string; off?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!off }} disabled={off} onPress={onPress} style={({ pressed }) => [s.control, off && { opacity: 0.25 }, pressed && { opacity: 0.6 }]}>
      <Icon name={icon} size={20} color={ink.text} />
    </Pressable>
  );
}

function Drawing({ scene, p }: { scene: Scene; p: number }) {
  switch (scene.id) {
    case "lift":
      return <Barbell plates={scene.plates} p={p} />;
    case "muscles":
      return <Muscles bars={scene.bars} p={p} />;
    case "food":
      return <Shaker fill={scene.fill} p={p} />;
    case "stronger":
      return <Climb points={scene.points} p={p} />;
    case "week":
      return <Week days={scene.days} p={p} />;
  }
}

/** Plates slide on from both sides, then the bar goes up. */
export function Barbell({ plates, p }: { plates: number; p: number }) {
  const loaded = Math.min(1, p / 0.75);
  const lift = ease((p - 0.75) / 0.25) * 34;
  const bend = lift * 0.08;
  return (
    <>
      <Line x1={20} y1={168} x2={300} y2={168} stroke={ink.line} strokeWidth={1.5} />
      <G transform={`translate(0 ${-lift})`}>
        <Path d={`M28 118Q160 ${118 - bend} 292 118`} stroke={art.steelLow} strokeWidth={6} fill="none" strokeLinecap="round" />
        <Path d={`M28 116.5Q160 ${116.5 - bend} 292 116.5`} stroke={art.steelHigh} strokeWidth={2} fill="none" strokeLinecap="round" />
        {[-1, 1].map((side) =>
          Array.from({ length: plates }, (_, i) => {
            const q = part(loaded, i, plates);
            const h = [98, 90, 78, 62, 46][i]!;
            const x = 160 + side * (72 + i * 13 + (1 - q) * 110);
            return <Rect key={`${side}${i}`} x={x - 5} y={118 - h / 2} width={10} height={h} rx={3} fill={i === 0 ? ink.ball : i % 2 ? ink.shade : art.rubber[1]} opacity={q} />;
          }),
        )}
        {[-1, 1].map((side) => (
          <Rect key={side} x={160 + side * 62 - 3} y={108} width={6} height={20} rx={2} fill={art.steelHigh} />
        ))}
      </G>
    </>
  );
}

function Muscles({ bars, p }: { bars: { name: string; sets: number }[]; p: number }) {
  const most = Math.max(...bars.map((b) => b.sets));
  const gap = 30;
  const top = 100 - ((bars.length - 1) * gap) / 2;
  return (
    <>
      {bars.map((b, i) => {
        const q = part(p, i, bars.length);
        const y = top + i * gap;
        return (
          <G key={b.name}>
            <SvgText x={28} y={y + 5} fontSize={14} fontFamily={FONT} fill={ink.text}>
              {b.name}
            </SvgText>
            <Rect x={112} y={y - 6} width={150} height={12} rx={3} fill={ink.line} />
            <Rect x={112} y={y - 6} width={Math.max(3, (b.sets / most) * 150 * q)} height={12} rx={3} fill={i === 0 ? ink.ball : ink.shade} />
            <SvgText x={274} y={y + 5} fontSize={14} fontFamily={FONT} fill={ink.muted}>
              {String(Math.round(b.sets * q))}
            </SvgText>
          </G>
        );
      })}
    </>
  );
}

/** A shaker that fills up to the goal line. It never overflows or empties: food isn't scored. */
function Shaker({ fill, p }: { fill: number; p: number }) {
  const id = `s${useId().replace(/\W/g, "")}`;
  const level = 168 - 112 * fill * p;
  const roll = Math.sin(p * 14) * 4 * (1 - p);
  const body = "M118 52H202L192 164Q191 172 183 172H137Q129 172 128 164Z";
  return (
    <>
      <Defs>
        <ClipPath id={id}>
          <Path d={body} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        <Path d={`M100 ${level + roll}Q130 ${level - 5 - roll} 160 ${level}T220 ${level - roll}V180H100Z`} fill={ink.ball} />
      </G>
      <Path d={body} fill="none" stroke={ink.text} strokeWidth={3} strokeLinejoin="round" />
      <Rect x={110} y={36} width={100} height={16} rx={4} fill={art.steelLow} />
      <Rect x={172} y={20} width={18} height={18} rx={4} fill={art.steelLow} />
      {[0.25, 0.5, 0.75].map((x) => (
        <Line key={x} x1={134 - x * 8} y1={168 - 112 * x} x2={148 - x * 8} y2={168 - 112 * x} stroke={ink.muted} strokeWidth={2} />
      ))}
    </>
  );
}

/** The real numbers, one for each workout. */
function Climb({ points, p }: { points: number[]; p: number }) {
  const [low, high] = [Math.min(...points), Math.max(...points)];
  const all = points.map((v, i) => [36 + (i / Math.max(1, points.length - 1)) * 248, 154 - ((v - low) / Math.max(0.01, high - low)) * 104] as const);
  const far = p * (all.length - 1);
  const i = Math.min(all.length - 2, Math.floor(far));
  const [a, b] = [all[i]!, all[i + 1]!];
  const tip = [a[0] + (b[0] - a[0]) * (far - i), a[1] + (b[1] - a[1]) * (far - i)] as const;
  const line = [...all.slice(0, i + 1), tip];
  return (
    <>
      <Line x1={24} y1={172} x2={296} y2={172} stroke={ink.line} strokeWidth={1.5} />
      {all.map(([x, y], k) => (
        <Line key={k} x1={x} y1={172} x2={x} y2={k <= far + 0.01 ? y : 172} stroke={ink.line} strokeWidth={6} />
      ))}
      <Polyline points={line.map((q) => q.join(",")).join(" ")} fill="none" stroke={ink.ball} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={tip[0]} cy={tip[1]} r={8} fill={ink.ball} />
      <Circle cx={tip[0]} cy={tip[1]} r={14} fill="none" stroke={ink.ball} strokeWidth={1.5} opacity={0.5 * p} />
    </>
  );
}

function Week({ days, p }: { days: { letter: string; done: boolean }[]; p: number }) {
  return (
    <>
      <Line x1={34} y1={100} x2={286} y2={100} stroke={art.steelLow} strokeWidth={5} strokeLinecap="round" />
      {days.map((d, i) => {
        const q = d.done ? part(p, i, days.length) : 0;
        const x = 40 + i * 40;
        return (
          <G key={i}>
            <Circle cx={x} cy={100} r={16} fill={ink.bg} stroke={d.done ? ink.ball : ink.shade} strokeWidth={2} />
            {q > 0 ? <Circle cx={x} cy={100} r={16 * q} fill={ink.ball} /> : null}
            <SvgText x={x} y={105} fontSize={14} fontFamily={FONT} textAnchor="middle" fill={q > 0.6 ? ink.bg : ink.muted}>
              {d.letter}
            </SvgText>
          </G>
        );
      })}
    </>
  );
}

const s = themedStyles(() => ({
  stage: { width: "100%", maxWidth: 520, alignSelf: "center", overflow: "hidden", borderRadius: radius.lg, backgroundColor: ink.bg, borderWidth: 1, borderColor: ink.line },
  bars: { flexDirection: "row", gap: 4, paddingHorizontal: space.lg, paddingTop: space.lg },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: ink.line, overflow: "hidden" },
  fill: { height: 3, backgroundColor: ink.ball },
  // The tallest words fit, so nothing below jumps between scenes.
  words: { minHeight: 196, paddingHorizontal: space.xl, gap: 2 },
  title: { color: ink.muted, fontSize: 15, lineHeight: 20, fontWeight: "500" },
  value: { color: ink.ball, fontSize: 38, lineHeight: 50, fontWeight: "800", fontVariant: ["tabular-nums"] },
  label: { color: ink.text, fontSize: 15, lineHeight: 21, fontWeight: "700" },
  why: { color: ink.muted, fontSize: 14, lineHeight: 20, marginTop: space.sm },
  controls: { flexDirection: "row", justifyContent: "center", gap: space.lg, paddingBottom: space.md },
  control: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
}));
