/**
 * The website's 12-column grid. In the installed app the same parts come out one
 * under the other, so a page is written once for both.
 */
import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { useLayout } from "../../lib/layout";
import { colors, font, space, themedStyles } from "../../theme";
import { Text } from "../Text";
import { Card, SectionTitle } from "../ui";

export function Grid({ children }: { children: ReactNode }) {
  return useLayout() === "app" ? <>{children}</> : <View style={s.grid}>{children}</View>;
}

/** @param wide columns out of 12 on a laptop, and `medium` on a tablet. On a phone's browser it's the full width. */
export function Cell({ wide, medium = 12, children }: { wide: number; medium?: number; children: ReactNode }) {
  const layout = useLayout();
  if (layout === "app") return <>{children}</>;
  const columns = layout === "wide" ? wide : layout === "medium" ? medium : 12;
  return (
    <View style={{ width: `${(columns / 12) * 100}%`, paddingHorizontal: space.lg, paddingVertical: space.sm }}>
      <View style={s.stack}>{children}</View>
    </View>
  );
}

/** A titled part of a page: a ruled section on the website, a title above its content in the app. */
export function Section({
  title,
  right,
  bare,
  fill = true,
  style,
  children,
}: {
  title: string;
  right?: ReactNode;
  /** No card around it in the app. */
  bare?: boolean;
  /** Stretches to the height of its neighbours on the website. */
  fill?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  if (useLayout() === "app") {
    return (
      <>
        <SectionTitle right={right}>{title}</SectionTitle>
        {bare ? children : <Card style={style}>{children}</Card>}
      </>
    );
  }
  return (
    <View style={[s.panel, fill && { flexGrow: 1 }]}>
      <View style={s.head}>
        <Text style={[font.heading, { flexShrink: 1 }]} accessibilityRole="header">
          {title}
        </Text>
        {right}
      </View>
      <View style={[{ flexGrow: 1 }, style]}>{children}</View>
    </View>
  );
}

const s = themedStyles(() => ({
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -space.lg, marginVertical: -space.sm },
  stack: { flexGrow: 1, gap: space.lg },
  /** A line on top instead of a box, like the sections of a printed log. */
  panel: { paddingTop: space.md, paddingBottom: space.xl, borderTopWidth: 1, borderColor: colors.border },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm, minHeight: 28, marginBottom: space.md },
}));
