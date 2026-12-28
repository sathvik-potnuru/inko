/**
 * A pinboard: cards of different heights packed into even columns. Cards are
 * moved, never rebuilt, so typing isn't lost when the window changes size.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Pressable, useWindowDimensions, View, type StyleProp, type ViewStyle } from "react-native";
import { TOP_BAR, useLayout } from "../lib/layout";
import { pack, zoomFor } from "../lib/pack";
import { colors, equipmentArt, font, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon, type IconName } from "./ui";

export interface Pin {
  id: string;
  /** Needs the whole width on a phone, where the two columns are narrow. */
  wideOnPhone?: boolean;
  /** "soft" gives one card on the board Inko's own tint. "picture" is dark in both themes. */
  tone?: "soft" | "picture";
  /** A picture above the rest of the card. It takes any height the card has left over. */
  picture?: { height: number; draw: (width: number, height: number, /** The pointer is on the card. */ over: boolean) => ReactNode };
  /** Makes the whole card a button. It then can't have controls of its own. */
  press?: { label: string; onPress: () => void };
  view?: ReactNode;
}

/** Pictures can use more room than settings can. */
const PICTURE_GROWS = 2;
/** On a very tall window the board stops here, so cards don't become mostly empty. */
const MOST_STRETCH = 1.6;

/** How much taller a card is than its contents. */
const Spare = createContext(0);

/**
 * @param scrolls true for a board that is as tall as its cards, instead of filling the window
 * @param most the most columns on a wide window. Few cards look better in fewer columns.
 */
export function PinBoard({ pins, scrolls = false, most = 4 }: { pins: Pin[]; scrolls?: boolean; most?: number }) {
  const layout = useLayout();
  const phone = layout === "app" || layout === "narrow";
  const gap = phone ? space.md : space.lg;
  const [outside, setOutside] = useState(0);
  const [top, setTop] = useState(0);
  const { height: windowHeight } = useWindowDimensions();
  // On the website's wide layout the board reaches the bottom of the window.
  const wide = !scrolls && layout === "wide" && outside > 0;
  const below = wide ? windowHeight - TOP_BAR - top - space.xxl : 0;
  const size = `${outside}x${below}`;
  /** Set when the enlarged cards were too tall for this window. */
  const [less, setLess] = useState({ size: "", zoom: 1 });
  const zoom = !wide ? 1 : less.size === size ? less.zoom : zoomFor(outside, below);
  const width = outside / zoom;
  const room = below / zoom;
  const columns = layout !== "wide" ? 2 : width >= 1000 ? Math.min(4, most) : 3;
  const [over, setOver] = useState<string | null>(null);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const column = (width - gap * (columns - 1)) / columns;
  const cards = pins.map((p) => ({
    height: (p.picture?.height ?? 0) + (heights[p.id] ?? 0),
    full: phone && p.wideOnPhone,
    grow: p.picture ? PICTURE_GROWS : 1,
  }));
  const needed = pack(cards, columns, gap).height;
  const fill = Math.min(room, needed * MOST_STRETCH);
  const { places, height } = pack(cards, columns, gap, Math.max(0, fill));
  const measured = pins.every((p) => !p.view || heights[p.id]);

  // Better a little smaller than having to scroll. It waits for the cards to be measured at the new size.
  const tooTall = wide && measured && zoom > 1 && needed > room + 1;
  useEffect(() => {
    if (!tooTall) return;
    const wait = setTimeout(() => setLess({ size, zoom: Math.max(1, zoom - 0.05) }), 80);
    return () => clearTimeout(wait);
  }, [tooTall, size, zoom]);

  return (
    <View
      style={{ height: height * zoom, opacity: measured ? 1 : 0 }}
      onLayout={(e) => {
        setOutside(e.nativeEvent.layout.width);
        setTop(e.nativeEvent.layout.y);
      }}
    >
      <View style={{ width, height, transform: [{ scale: zoom }], transformOrigin: "0 0" }}>
        {width > 0
          ? pins.map((p, i) => (
              // The card can be taller than its contents, so only the inside is measured.
              // Its height is a minimum: on a phone, a fixed one also limits what the inside can measure.
              <Card
                key={p.id}
                press={p.press}
                onOver={(on) => setOver(on ? p.id : null)}
                style={[
                  s.card,
                  p.tone === "soft" && { backgroundColor: colors.accentSoft },
                  p.tone === "picture" && { backgroundColor: equipmentArt.tile[1] },
                  { top: places[i]!.top, left: places[i]!.column * (column + gap), width: cards[i]!.full ? width : column, minHeight: places[i]!.height },
                ]}
              >
                {p.picture?.draw(cards[i]!.full ? width : column, p.picture.height + places[i]!.height - cards[i]!.height, over === p.id)}
                {p.view ? (
                  <View
                    onLayout={(e) => {
                      const h = e.nativeEvent.layout.height;
                      setHeights((old) => (old[p.id] === h ? old : { ...old, [p.id]: h }));
                    }}
                  >
                    <Spare.Provider value={layout === "wide" && !p.picture ? places[i]!.height - cards[i]!.height : 0}>{p.view}</Spare.Provider>
                  </View>
                ) : null}
              </Card>
            ))
          : null}
      </View>
    </View>
  );
}

function Card({ press, onOver, style, children }: { press: Pin["press"]; onOver: (on: boolean) => void; style: StyleProp<ViewStyle>; children: ReactNode }) {
  if (!press) return <View style={style}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={press.label}
      onPress={press.onPress}
      onHoverIn={() => onOver(true)}
      onHoverOut={() => onOver(false)}
      style={({ pressed }) => [style, pressed && { opacity: 0.8 }]}
    >
      {children}
    </Pressable>
  );
}

/** A pin's icon, title and controls. */
export function PinCard({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  const layout = useLayout();
  const phone = layout === "app" || layout === "narrow";
  const spare = useContext(Spare);
  return (
    <View style={[s.inside, (phone || layout === "wide") && { padding: space.lg }]}>
      <View style={[{ gap: space.sm }, layout === "wide" && { flexDirection: "row", alignItems: "center" }]}>
        <Icon name={icon} size={22} color={colors.accent} />
        <Text style={font.heading} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {/* Moved, not padded: the card is measured without its spare room. */}
      <View style={{ gap: space.md, transform: [{ translateY: spare / 2 }] }}>{children}</View>
    </View>
  );
}

const s = themedStyles(() => ({
  card: { position: "absolute", overflow: "hidden", borderRadius: radius.lg, backgroundColor: colors.card },
  inside: { padding: 20, gap: space.md },
}));
