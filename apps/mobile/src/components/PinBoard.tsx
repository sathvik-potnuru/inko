/**
 * A pinboard: cards of different heights packed into even columns. Cards are
 * moved, never rebuilt, so typing isn't lost when the window changes size.
 */
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useLayout } from "../lib/layout";
import { pack } from "../lib/pack";
import { colors, font, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon, type IconName } from "./ui";

export interface Pin {
  id: string;
  /** Needs the whole width on a phone, where the two columns are narrow. */
  wideOnPhone?: boolean;
  view: ReactNode;
}

export function PinBoard({ pins }: { pins: Pin[] }) {
  const layout = useLayout();
  const phone = layout === "app" || layout === "narrow";
  const columns = layout === "wide" ? 3 : 2;
  const gap = phone ? space.md : space.lg;
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const column = (width - gap * (columns - 1)) / columns;
  const cards = pins.map((p) => ({ height: heights[p.id] ?? 0, full: phone && p.wideOnPhone }));
  const { places, height } = pack(cards, columns, gap);
  const measured = pins.every((p) => heights[p.id]);

  return (
    <View style={{ height, opacity: measured ? 1 : 0 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0
        ? pins.map((p, i) => (
            <View
              key={p.id}
              onLayout={(e) => {
                const h = e.nativeEvent.layout.height;
                setHeights((old) => (old[p.id] === h ? old : { ...old, [p.id]: h }));
              }}
              style={{ position: "absolute", top: places[i]!.top, left: places[i]!.column * (column + gap), width: cards[i]!.full ? width : column }}
            >
              {p.view}
            </View>
          ))
        : null}
    </View>
  );
}

/** @param tone "soft" gives one card on the board Inko's own tint */
export function PinCard({ icon, title, tone, children }: { icon: IconName; title: string; tone?: "soft"; children: ReactNode }) {
  const layout = useLayout();
  const phone = layout === "app" || layout === "narrow";
  return (
    <View style={[s.card, phone && { padding: space.lg }, tone === "soft" && { backgroundColor: colors.accentSoft }]}>
      <View style={{ gap: space.sm }}>
        <Icon name={icon} size={22} color={colors.accent} />
        <Text style={font.heading} accessibilityRole="header">
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

const s = themedStyles(() => ({
  card: { padding: 20, gap: space.md, borderRadius: radius.lg, backgroundColor: colors.card },
}));
