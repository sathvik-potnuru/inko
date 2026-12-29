import { useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./Text";
import { monthName } from "../lib/format";
import { colors, font, radius, themedStyles } from "../theme";
import { IconButton } from "./ui";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function key(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** A month grid, Monday first, with training days filled in. */
export function MonthCalendar({ trained, onPressDay }: { trained: Set<string>; onPressDay?: (dayKey: string) => void }) {
  const today = new Date();
  const [cursor, setCursor] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const first = new Date(cursor.y, cursor.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const days = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const count = Array.from({ length: days }, (_, i) => key(cursor.y, cursor.m, i + 1)).filter((k) => trained.has(k)).length;
  const todayKey = key(today.getFullYear(), today.getMonth(), today.getDate());

  const move = (by: number) => {
    const d = new Date(cursor.y, cursor.m + by, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };

  return (
    <View>
      <View style={s.head}>
        <IconButton name="chevron-back" label="Previous month" onPress={() => move(-1)} />
        <View style={{ alignItems: "center" }}>
          <Text style={font.heading}>
            {monthName(cursor.m)} {cursor.y}
          </Text>
          <Text style={font.tiny}>
            {count} {count === 1 ? "workout day" : "workout days"}
          </Text>
        </View>
        <IconButton name="chevron-forward" label="Next month" onPress={() => move(1)} />
      </View>
      <View style={s.grid}>
        {WEEKDAYS.map((d, i) => (
          <Text key={`h${i}`} style={[font.tiny, s.cell, { textAlign: "center" }]}>
            {d}
          </Text>
        ))}
        {cells.map((d, i) => {
          if (d === null) return <View key={i} style={s.cell} />;
          const k = key(cursor.y, cursor.m, d);
          const on = trained.has(k);
          return (
            <View key={i} style={s.cell}>
              <Pressable
                disabled={!on || !onPressDay}
                accessibilityRole={on && onPressDay ? "button" : undefined}
                accessibilityLabel={on && onPressDay ? `Workout on ${d} ${monthName(cursor.m)}` : undefined}
                hitSlop={4}
                onPress={() => onPressDay?.(k)}
                style={({ pressed }) => [s.day, pressed && { opacity: 0.6 }, on && s.dayOn, k === todayKey && !on && s.dayToday]}
              >
                <Text style={[s.dayText, on && { color: colors.onAccent, fontWeight: "700" }]}>{d}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const s = themedStyles(() => ({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 3 },
  day: { width: 34, height: 34, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  dayOn: { backgroundColor: colors.accent },
  dayToday: { borderWidth: 1, borderColor: colors.accent },
  dayText: { color: colors.text, fontSize: 13 },
}));
