/**
 * A pinboard: cards of different heights packed into even columns. Cards are
 * moved, never rebuilt, so typing isn't lost when the window changes size.
 */
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { useLayout } from "../lib/layout";
import { pack } from "../lib/pack";
import { colors, equipmentArt, font, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon, type IconName } from "./ui";

export interface Pin {
  id: string;
  /** Needs the whole width on a phone, where the two columns are narrow. */
  wideOnPhone?: boolean;
  /** "soft" gives one card on the board Inko's own tint. "picture" is dark in both themes. */
  tone?: "soft" | "picture";
  view: ReactNode;
}

export function PinBoard({ pins }: { pins: Pin[] }) {
  const layout = useLayout();
  const phone = layout === "app" || layout === "narrow";
  const gap = phone ? space.md : space.lg;
  const [width, setWidth] = useState(0);
  const columns = layout !== "wide" ? 2 : width >= 1000 ? 4 : 3;
  const [heights, setHeights] = useState<Record<string, number>>({});
  const column = (width - gap * (columns - 1)) / columns;
  const cards = pins.map((p) => ({ height: heights[p.id] ?? 0, full: phone && p.wideOnPhone }));
  const { places, height } = pack(cards, columns, gap);
  const measured = pins.every((p) => heights[p.id]);

  return (
    <View style={{ height, opacity: measured ? 1 : 0 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0
        ? pins.map((p, i) => (
            // The card can be taller than its contents, so only the inside is measured.
            <View
              key={p.id}
              style={[
                s.card,
                p.tone === "soft" && { backgroundColor: colors.accentSoft },
                p.tone === "picture" && { backgroundColor: equipmentArt.tile[1] },
                { top: places[i]!.top, left: places[i]!.column * (column + gap), width: cards[i]!.full ? width : column, height: places[i]!.height },
              ]}
            >
              <View
                onLayout={(e) => {
                  const h = e.nativeEvent.layout.height;
                  setHeights((old) => (old[p.id] === h ? old : { ...old, [p.id]: h }));
                }}
              >
                {p.view}
              </View>
            </View>
          ))
        : null}
    </View>
  );
}

/** A pin's icon, title and controls. */
export function PinCard({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  const layout = useLayout();
  const phone = layout === "app" || layout === "narrow";
  return (
    <View style={[s.inside, (phone || layout === "wide") && { padding: space.lg }]}>
      <View style={[{ gap: space.sm }, layout === "wide" && { flexDirection: "row", alignItems: "center" }]}>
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
  card: { position: "absolute", overflow: "hidden", borderRadius: radius.lg, backgroundColor: colors.card },
  inside: { padding: 20, gap: space.md },
}));
