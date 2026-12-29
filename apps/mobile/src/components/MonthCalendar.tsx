/**
 * A month of training, Monday first. A training day is painted like its routine's
 * card, in the colour of the muscle it trained most, with a strip for all its
 * muscles if there were more. Rest days stay quiet, so the pattern of the month
 * shows from far away. Each week ends with how it went against the weekly goal. With
 * room, tiles also name the workout and the month's totals stand beside them.
 *
 * The month fills in day by day when it's scrolled into view or another month is chosen.
 */
import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { MUSCLE_LABEL } from "../lib/exercises";
import { formatVolume, monthName } from "../lib/format";
import { inTurn } from "../lib/drawIn";
import { mostlyFor } from "../lib/plates";
import { dayKey, monthOf, type MonthDay } from "../lib/stats";
import { useStore } from "../store";
import { colors, enamel, font, inkOn, plate, platePaint, radius, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon, IconButton } from "./ui";
import { CountUp } from "./CountUp";
import { useDrawIn } from "./useDrawIn";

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
  const { ref, t } = useDrawIn(`${cursor.y}-${cursor.m}`, 1400);
  const order = month.weeks.flatMap((w) => w.days.flatMap((d) => (d?.names.length ? [d.key] : [])));
  const shown = (key: string) => inTurn(t, order.indexOf(key), order.length);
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

  const fullBody = month.weeks.some((w) => w.days.some((d) => d && mostlyFor(d.muscles) === "full"));
  // The colours need their names beside them.
  const legend = month.muscles.length ? (
    <View style={s.legend}>
      {month.muscles.map(({ muscle }) => (
        <View key={muscle} style={s.legendItem}>
          <View style={[s.dot, { backgroundColor: enamel[muscle] }]} />
          <Text style={font.tiny}>{MUSCLE_LABEL[muscle]}</Text>
        </View>
      ))}
      {fullBody ? (
        <View style={s.legendItem}>
          <View style={[s.dot, { backgroundColor: enamel.full }]} />
          <Text style={font.tiny}>Full body</Text>
        </View>
      ) : null}
    </View>
  ) : null;

  return (
    <View ref={ref} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={roomy && s.beside}>
      <View style={roomy ? s.side : undefined}>
        <View style={s.head}>
          <IconButton name="chevron-back" label="Previous month" onPress={() => move(-1)} />
          <Text style={[font.section, { flex: 1, textAlign: "center" }]} numberOfLines={1}>{`${name} ${cursor.y}`}</Text>
          {latest ? <View style={{ width: 44 }} /> : <IconButton name="chevron-forward" label="Next month" onPress={() => move(1)} />}
        </View>
        <View style={roomy ? s.totals : s.totalsRow}>
          {totals.map(([value, label], i) => (
            // The weight in the middle is the longest.
            <View key={label} style={!roomy && { flex: i === 1 ? 1.4 : 1 }}>
              <CountUp style={[s.total, roomy && s.totalBig]} value={value} />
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
        {month.weeks.map((w) => {
          // The goal shows once the week's last training day is there.
          const last = w.days.findLast((d) => d?.names.length);
          const result = last ? shown(last.key) : 1;
          return (
            <View key={w.key} style={s.week}>
              {w.days.map((d, i) =>
                d ? <Day key={d.key} day={d} roomy={roomy} today={today} month={name} shown={d.names.length ? shown(d.key) : 1} onPress={onPressDay} /> : <View key={i} style={[s.slot, roomy && s.roomy]} />,
              )}
              <View style={[s.goal, { opacity: result, transform: [{ scale: 0.6 + 0.4 * result }] }]} accessible accessibilityLabel={w.trained ? `${w.trained} of ${weeklyGoal} days this week` : undefined}>
                {w.trained >= weeklyGoal ? (
                  <Icon name="checkmark-circle" size={20} color={colors.success} />
                ) : w.trained ? (
                  <Text style={[font.small, s.count]}>{`${w.trained}/${weeklyGoal}`}</Text>
                ) : null}
              </View>
            </View>
          );
        })}
        {roomy ? null : legend}
      </View>
    </View>
  );
}

interface DayProps {
  day: MonthDay;
  roomy: boolean;
  today: string;
  month: string;
  /** How far its paint has come in, 0 to 1. */
  shown: number;
  onPress: (key: string) => void;
}

function Day({ day, roomy, today, month, shown, onPress }: DayProps) {
  const number = Number(day.key.slice(8));
  const now = day.key === today;
  const tile = [s.slot, roomy && s.roomy, day.key < today && s.rest];
  const digits = <Text style={[s.number, day.key > today && { color: colors.textFaint }]}>{number}</Text>;
  if (!day.names.length) {
    return (
      <View style={[tile, now && s.today]}>
        {digits}
        {now && roomy ? <Text style={font.tiny}>Today</Text> : null}
      </View>
    );
  }
  const what = day.names.length > 1 ? `${day.names.length} workouts` : day.names[0]!;
  const sets = `${day.sets} ${day.sets === 1 ? "set" : "sets"}`;
  const paint = enamel[mostlyFor(day.muscles) ?? ""] ?? platePaint.black;
  const ink = { color: inkOn(paint) };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${number} ${month}: ${what}, ${sets}, ${day.muscles.map((m) => MUSCLE_LABEL[m.muscle].toLowerCase()).join(", ")}`}
      onPress={() => onPress(day.key)}
      style={({ pressed }) => [tile, pressed && { opacity: 0.7 }]}
    >
      {/* The plain day stays underneath, so there's never a hole while the paint comes in. */}
      {digits}
      <View style={[s.paint, roomy && s.roomy, { backgroundColor: paint, opacity: shown, transform: [{ scale: 0.7 + 0.3 * shown }] }]}>
        <Text style={[s.number, ink]}>{number}</Text>
        {roomy ? (
          <Text style={[s.name, what.length > 8 && s.longName, ink]} numberOfLines={1}>
            {what}
          </Text>
        ) : null}
        {day.muscles.length > 1 ? (
          <View style={s.strip}>
            {day.muscles.map((m) => (
              <View key={m.muscle} style={{ flex: m.sets, backgroundColor: enamel[m.muscle] }} />
            ))}
          </View>
        ) : null}
      </View>
      {now ? <View pointerEvents="none" style={[s.paint, s.today]} /> : null}
    </Pressable>
  );
}

const s = themedStyles(() => ({
  beside: { flexDirection: "row", gap: space.xl },
  side: { width: 200, gap: space.lg },
  head: { flexDirection: "row", alignItems: "center" },
  totals: { gap: space.md },
  totalsRow: { flexDirection: "row", gap: space.sm, marginTop: space.sm, marginBottom: space.lg },
  total: { ...plate, color: colors.text, fontSize: 28, lineHeight: 32 },
  totalBig: { fontSize: 38, lineHeight: 40 },
  week: { flexDirection: "row", gap: 4, marginBottom: 4, alignItems: "center" },
  weekday: { flex: 1, textAlign: "center" },
  slot: { flex: 1, minWidth: 0, height: 48, alignItems: "center", justifyContent: "center", borderRadius: radius.sm },
  roomy: { height: 80, alignItems: "flex-start", justifyContent: "flex-start", paddingHorizontal: 12, paddingTop: 8 },
  rest: { backgroundColor: colors.card },
  today: { borderWidth: 2, borderColor: colors.accent, borderRadius: radius.sm },
  paint: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", borderRadius: radius.sm, overflow: "hidden" },
  number: { color: colors.textMuted, fontSize: 14, lineHeight: 20, fontWeight: "700", fontVariant: ["tabular-nums"] },
  name: { ...plate, fontSize: 28, lineHeight: 32, maxWidth: "100%" },
  /** So a name like "Calisthenics" fits in the tile. */
  longName: { fontSize: 20 },
  // Lines in the page's colour keep each muscle apart from the paint and from the next one.
  strip: { position: "absolute", left: 0, right: 0, bottom: 0, height: 8, paddingTop: 2, flexDirection: "row", gap: 2, backgroundColor: colors.bg },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: space.md, rowGap: 4, marginTop: space.sm },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  goal: { width: 34, alignItems: "center" },
  count: { fontVariant: ["tabular-nums"] },
}));
