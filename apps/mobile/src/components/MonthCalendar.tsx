/**
 * A month of training, Monday first. Each training day is a tile with a strip in the
 * colours of the muscles it trained, and each week ends with how it went against the weekly goal. With room,
 * tiles also name the workout and the month's totals stand beside them.
 */
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { MUSCLE_LABEL } from "../lib/exercises";
import { formatVolume, monthName } from "../lib/format";
import { dayKey, monthOf, type MonthDay } from "../lib/stats";
import { useStore } from "../store";
import { colors, font, muscleColors, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon, IconButton } from "./ui";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** From this width there is room for names, and for the totals at the side. */
const ROOMY = 640;

export function MonthCalendar({ onPressDay }: { onPressDay: (dayKey: string) => void }) {
  const workouts = useStore((st) => st.workouts);
  const { weeklyGoal, unit } = useStore((st) => st.profile);
  const today = dayKey(new Date());
  const [cursor, setCursor] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [width, setWidth] = useState(0);
  const roomy = width >= ROOMY;
  const month = useMemo(() => monthOf(workouts, cursor.y, cursor.m), [workouts, cursor]);
  const name = monthName(cursor.m);
  const latest = `${cursor.y}-${String(cursor.m + 1).padStart(2, "0")}` >= today.slice(0, 7);

  const move = (by: number) => {
    const d = new Date(cursor.y, cursor.m + by, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };
  const met = month.weeks.filter((w) => w.trained >= weeklyGoal).length;
  const totals = [
    [String(month.trained), month.trained === 1 ? "workout day" : "workout days"],
    [formatVolume(month.volumeKg, unit), "lifted"],
    [String(met), met === 1 ? "week on goal" : "weeks on goal"],
  ] as const;

  // The colours need their names beside them.
  const legend = month.muscles.length ? (
    <View style={s.legend}>
      {month.muscles.map(({ muscle }) => (
        <View key={muscle} style={s.legendItem}>
          <View style={[s.dot, { backgroundColor: muscleColors[muscle] }]} />
          <Text style={font.tiny}>{MUSCLE_LABEL[muscle]}</Text>
        </View>
      ))}
    </View>
  ) : null;

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={roomy && s.beside}>
      <View style={roomy ? s.side : undefined}>
        <View style={s.head}>
          <IconButton name="chevron-back" label="Previous month" onPress={() => move(-1)} />
          <Text style={[font.heading, { flex: 1, textAlign: "center" }]}>{`${name} ${cursor.y}`}</Text>
          {latest ? <View style={{ width: 44 }} /> : <IconButton name="chevron-forward" label="Next month" onPress={() => move(1)} />}
        </View>
        <View style={roomy ? s.totals : s.totalsRow}>
          {totals.map(([value, label]) => (
            <View key={label} style={!roomy && { flex: 1 }}>
              <Text style={[s.total, roomy && s.totalBig]} numberOfLines={1} adjustsFontSizeToFit>
                {value}
              </Text>
              <Text style={font.tiny}>{label}</Text>
            </View>
          ))}
        </View>
        {roomy ? legend : null}
      </View>

      <View style={roomy ? { flex: 1 } : undefined}>
        <View style={s.week}>
          {WEEKDAYS.map((d) => (
            <Text key={d} style={[font.tiny, s.weekday]}>
              {roomy ? d : d[0]}
            </Text>
          ))}
          <Text style={[font.tiny, s.goal, { textAlign: "center" }]}>Goal</Text>
        </View>
        {month.weeks.map((w) => (
          <View key={w.key} style={s.week}>
            {w.days.map((d, i) =>
              d ? <Day key={d.key} day={d} roomy={roomy} today={today} month={name} onPress={onPressDay} /> : <View key={i} style={[s.slot, roomy && s.roomy]} />,
            )}
            <View style={s.goal} accessible accessibilityLabel={w.trained ? `${w.trained} of ${weeklyGoal} days this week` : undefined}>
              {w.trained >= weeklyGoal ? (
                <Icon name="checkmark-circle" size={20} color={colors.success} />
              ) : w.trained ? (
                <Text style={[font.small, s.count]}>{`${w.trained}/${weeklyGoal}`}</Text>
              ) : null}
            </View>
          </View>
        ))}
        {roomy ? null : legend}
      </View>
    </View>
  );
}

function Day({ day, roomy, today, month, onPress }: { day: MonthDay; roomy: boolean; today: string; month: string; onPress: (key: string) => void }) {
  const number = Number(day.key.slice(8));
  const tall = { height: roomy ? 68 : 44 };
  if (!day.names.length) {
    const now = day.key === today;
    return (
      <View style={[s.slot, tall, roomy && s.roomy, day.key < today && s.rest, now && s.today]}>
        <Text style={[s.number, day.key > today && { color: colors.textFaint }]}>{number}</Text>
        {now && roomy ? <Text style={font.tiny}>Today</Text> : null}
      </View>
    );
  }
  const what = day.names.length > 1 ? `${day.names.length} workouts` : day.names[0]!;
  const sets = `${day.sets} ${day.sets === 1 ? "set" : "sets"}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${number} ${month}: ${what}, ${sets}, ${day.muscles.map((m) => MUSCLE_LABEL[m.muscle].toLowerCase()).join(", ")}`}
      onPress={() => onPress(day.key)}
      style={({ pressed }) => [s.slot, tall, roomy && s.roomy, s.on, pressed && { opacity: 0.7 }]}
    >
      <Text style={[s.number, s.onText]}>{number}</Text>
      {roomy ? (
        <Text style={[s.name, s.onText]} numberOfLines={1}>
          {what}
        </Text>
      ) : null}
      <View style={s.strip}>
        {day.muscles.map((m) => (
          <View key={m.muscle} style={{ flex: m.sets, backgroundColor: muscleColors[m.muscle] }} />
        ))}
      </View>
    </Pressable>
  );
}

const s = themedStyles(() => ({
  beside: { flexDirection: "row", gap: space.xl },
  side: { width: 200, gap: space.lg },
  head: { flexDirection: "row", alignItems: "center" },
  totals: { gap: space.md },
  totalsRow: { flexDirection: "row", gap: space.sm, marginBottom: space.md },
  total: { color: colors.text, fontSize: 17, lineHeight: 24, fontWeight: "800", fontVariant: ["tabular-nums"] },
  totalBig: { fontSize: 26, lineHeight: 34 },
  week: { flexDirection: "row", gap: 4, marginBottom: 4, alignItems: "center" },
  weekday: { flex: 1, textAlign: "center" },
  slot: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center", borderRadius: radius.sm, overflow: "hidden", borderWidth: 1.5, borderColor: "transparent" },
  roomy: { alignItems: "flex-start", justifyContent: "flex-start", paddingHorizontal: 10, paddingTop: 8 },
  rest: { backgroundColor: colors.cardRaised },
  today: { borderColor: colors.accent },
  on: { backgroundColor: colors.accent, borderColor: colors.accent },
  number: { color: colors.textMuted, fontSize: 14, lineHeight: 20, fontWeight: "700", fontVariant: ["tabular-nums"] },
  name: { fontSize: 13, lineHeight: 18, fontWeight: "500", maxWidth: "100%" },
  onText: { color: colors.onAccent },
  // On its own ground, because some muscle colours are close to the accent.
  strip: { position: "absolute", left: 3, right: 3, bottom: 2, height: 8, padding: 1.5, flexDirection: "row", gap: 1.5, borderRadius: 2, backgroundColor: colors.onAccent },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: space.md, rowGap: 4, marginTop: space.sm },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  goal: { width: 34, alignItems: "center" },
  count: { fontVariant: ["tabular-nums"] },
}));
