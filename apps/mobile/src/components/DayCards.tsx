/** On Progress: how things are going in a sentence or three, body weight, and today's food. */
import { useRouter } from "expo-router";
import { View } from "react-native";
import { bodyTrend, emptyDay, shown, showWater } from "../lib/dayLog";
import { formatDate, formatNumber } from "../lib/format";
import { guideRef } from "../lib/guideTargets";
import { summary } from "../lib/history";
import { useLayout } from "../lib/layout";
import { buzz } from "../lib/platform";
import { dayKey } from "../lib/stats";
import { VOICE_TEXT } from "../lib/voiceText";
import { useStore } from "../store";
import { colors, font, plate, space, themedStyles } from "../theme";
import { voiceAvailable } from "../lib/voiceApi";
import { Sparkline } from "./charts";
import { ScanTiles } from "./ScanTiles";
import { Text } from "./Text";
import { Button } from "./ui";
import { Cell, Section } from "./web/Grid";

/** The same answer as asking "How am I doing?", in the chosen language. Like the rest of this page, only finished workouts count. */
export function HowAmIDoing() {
  const wide = useLayout() === "wide";
  const language = useStore((st) => st.language);
  const workouts = useStore((st) => st.workouts);
  const goal = useStore((st) => st.profile.weeklyGoal);
  return (
    <Section title="How you're doing">
      <View ref={guideRef("doing")} collapsable={false}>
        <Text style={[s.summary, wide && { fontSize: 52, lineHeight: 54 }]}>{summary("week", workouts, null, goal, VOICE_TEXT[language ?? "en"])}</Text>
      </View>
    </Section>
  );
}

export function DayCards() {
  return (
    <>
      {voiceAvailable ? (
        <Cell wide={12}>
          <ScanTiles topics={["meal", "report"]} />
        </Cell>
      ) : null}
      <Cell wide={6} medium={6}>
        <FoodCard />
      </Cell>
      <Cell wide={6} medium={6}>
        <BodyCard />
      </Cell>
    </>
  );
}

function FoodCard() {
  const router = useRouter();
  const today = dayKey(new Date());
  const day = useStore((st) => st.days.find((d) => d.id === today)) ?? emptyDay(today);
  const goal = useStore((st) => st.proteinGoal);
  const add = (field: "proteinG" | "waterMl", amount: number) => {
    buzz("tap");
    const now = useStore.getState().days.find((d) => d.id === today)?.[field] ?? 0;
    useStore.getState().logDay(today, { [field]: now + amount });
  };
  const protein = day.proteinG ?? 0;
  return (
    <Section title="Food today" right={<Button small variant="ghost" label="Edit" onPress={() => router.push("/log")} />} style={{ gap: space.md }}>
      {day.energyKcal === null ? null : (
        <View style={{ gap: 6 }}>
          <Text style={font.small}>Calories, about</Text>
          <Text style={s.value}>{formatNumber(day.energyKcal)} kcal</Text>
        </View>
      )}
      <View style={s.line}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={font.small}>Protein</Text>
          <Text style={s.value}>
            {protein} g{goal ? <Text style={font.small}> of {goal} g</Text> : null}
          </Text>
        </View>
        <Button small label="+20 g" onPress={() => add("proteinG", 20)} />
      </View>
      {goal ? (
        <View style={s.track}>
          <View style={[s.fill, { width: `${Math.min(1, protein / goal) * 100}%`, backgroundColor: protein >= goal ? colors.success : colors.accent }]} />
        </View>
      ) : null}
      <View style={s.line}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={font.small}>Water</Text>
          <Text style={s.value}>{showWater(day.waterMl ?? 0)}</Text>
        </View>
        <Button small label="+250 ml" onPress={() => add("waterMl", 250)} />
      </View>
    </Section>
  );
}

function BodyCard() {
  const router = useRouter();
  const days = useStore((st) => st.days);
  const unit = useStore((st) => st.profile.unit);
  const weight = bodyTrend(days, "weightKg");
  const change = weight?.change == null ? null : Math.round(shown("weightKg", weight.change, unit) * 10) / 10;
  return (
    <Section title="Body weight" right={<Button small variant="ghost" label={weight ? "Edit" : "Add"} onPress={() => router.push("/log")} />} style={{ gap: space.sm }}>
      {weight ? (
        <>
          <Text style={s.value}>
            {formatNumber(shown("weightKg", weight.latest, unit))} {unit}
          </Text>
          <Text style={font.small}>
            {weight.day === dayKey(new Date()) ? "Today" : formatDate(`${weight.day}T12:00:00`)}
            {change === null ? "" : change === 0 ? " · the same as at the start of the chart" : ` · ${change > 0 ? "+" : "−"}${formatNumber(Math.abs(change))} ${unit} in the chart`}
          </Text>
          {weight.points.length > 1 ? <Sparkline points={weight.points} plain /> : null}
        </>
      ) : (
        <Text style={font.small}>Weigh yourself now and then, and the line shows up here. Only you can see it.</Text>
      )}
    </Section>
  );
}

const s = themedStyles(() => ({
  summary: { ...plate, color: colors.text, fontSize: 38, lineHeight: 42 },
  line: { flexDirection: "row", alignItems: "center", gap: space.md },
  value: { color: colors.text, ...plate, fontSize: 38, lineHeight: 40, fontVariant: ["tabular-nums"] },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
}));
