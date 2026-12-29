/**
 * The names of a long page's sections, in one row that stays at the top. Tapping one
 * goes there, and the one being read is marked, so people always know where they are.
 */
import { useRef, useState, type RefObject } from "react";
import { Pressable, ScrollView, View, type ScrollViewInstance } from "react-native";
import { useReducedMotion } from "../lib/platform";
import { colors, space, themedStyles } from "../theme";
import { Text } from "./Text";

/** Height of the row. A section stops just under it. */
const MENU = 52;
/**
 * Follows which section is on the screen.
 *
 * @param ids the sections, from top to bottom
 * @returns `scroller` and `onScrollTo` for Screen, `place` for each section's onLayout, and what SectionMenu needs
 */
export function useSections(ids: string[]) {
  const scroller = useRef<ScrollViewInstance>(null);
  const tops = useRef<Record<string, number>>({});
  /** Where the last tap is taking the page, and how far away that still is. */
  const aim = useRef<{ y: number; left: number } | null>(null);
  const now = useRef(0);
  const calm = useReducedMotion();
  const [at, setAt] = useState(ids[0]);
  return {
    scroller: scroller as RefObject<ScrollViewInstance | null>,
    at: at && ids.includes(at) ? at : ids[0],
    place: (id: string, y: number) => void (tops.current[id] = y),
    onScrollTo: (y: number, atEnd: boolean) => {
      now.current = y;
      // A tapped section stays marked while the page moves towards it, however slowly, and
      // also when the page ends before that section reaches the top. Moving away ends this.
      if (aim.current) {
        const left = Math.abs(y - aim.current.y);
        if (left <= aim.current.left + 2) return void (aim.current.left = left);
        aim.current = null;
      }
      // The last section that has reached the upper part of the screen. At the end of the page it's the last one.
      setAt(ids.findLast((id, i) => (atEnd && i === ids.length - 1) || (tops.current[id] ?? Infinity) <= y + MENU + 80) ?? ids[0]!);
    },
    go: (id: string) => {
      const y = Math.max(0, (tops.current[id] ?? 0) - MENU);
      aim.current = { y, left: Math.abs(y - now.current) };
      setAt(id);
      scroller.current?.scrollTo({ y, animated: !calm });
    },
  };
}

export function SectionMenu({ items, at, onGo }: { items: { id: string; title: string }[]; at?: string; onGo: (id: string) => void }) {
  return (
    <View style={s.bar}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {items.map(({ id, title }) => {
          const on = id === at;
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={`Go to ${title}`}
              accessibilityState={{ selected: on }}
              aria-current={on ? "true" : undefined}
              onPress={() => onGo(id)}
              style={({ pressed }) => [s.item, on && s.on, pressed && { opacity: 0.6 }]}
            >
              <Text style={[s.text, on && { color: colors.text }]}>{title}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const s = themedStyles(() => ({
  // Its own ground, because the cards pass under it.
  bar: { height: MENU, backgroundColor: colors.bg, borderBottomWidth: 1, borderColor: colors.border },
  row: { gap: space.xl },
  item: { height: MENU - 1, minWidth: 44, justifyContent: "center", borderBottomWidth: 3, borderTopWidth: 3, borderColor: "transparent" },
  on: { borderBottomColor: colors.accent },
  text: { color: colors.textMuted, fontSize: 15, fontWeight: "700" },
}));
