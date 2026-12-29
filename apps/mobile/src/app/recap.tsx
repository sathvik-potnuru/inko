/** The story of a day or a week: `?of=day` or `?of=week`, and `&key=` for an older one. */
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { RecapPlayer, type PlayerHandle } from "../components/RecapPlayer";
import { markSeen, RecapShare, RecapWhen, useLog } from "../components/RecapParts";
import { Text } from "../components/Text";
import { Button, Chip, Empty, IconButton, Screen, Toggle } from "../components/ui";
import { Cell, Grid, Section } from "../components/web/Grid";
import { dayFrom } from "../lib/dayLog";
import { keyNow, makeRecap, type Of } from "../lib/recap";
import { colors, font, space, themedStyles } from "../theme";

const isDay = (key?: string): key is string => /^\d{4}-\d{2}-\d{2}$/.test(key ?? "") && !Number.isNaN(Date.parse(key!));

export default function RecapPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ of?: string; key?: string }>();
  const log = useLog();
  const [of, setOf] = useState<Of>(params.of === "day" ? "day" : "week");
  const [key, setKey] = useState(() => (isDay(params.key) ? params.key : keyNow(of)));
  /** Whether food is part of what's shared. What's on screen always matches it. */
  const [food, setFood] = useState<boolean | null>(null);
  const player = useRef<PlayerHandle>(null);

  const full = useMemo(() => makeRecap(of, key, log), [of, key, log]);
  const hasFood = !!full?.scenes.some((x) => x.id === "food");
  const shared = useMemo(() => makeRecap(of, key, log, { food: food === true }), [of, key, log, food]);
  useEffect(() => {
    if (full) markSeen(of, key);
  }, [of, key, !!full]);

  const pick = (next: Of) => {
    setOf(next);
    setKey(keyNow(next));
    setFood(null);
  };
  const step = (by: number) => {
    setKey(dayFrom(key, by * (of === "day" ? 1 : 7)));
    setFood(null);
  };
  const latest = key >= keyNow(of);
  // Someone who hasn't touched the food switch still sees their food here. Only what they share leaves it out.
  const shown = (food === false && shared) || full;

  return (
    <Screen
      header={
        <View style={s.top}>
          <IconButton name="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} size={24} color={colors.text} />
          <Text style={[font.title, { flex: 1 }]} accessibilityRole="header">
            Your story
          </Text>
        </View>
      }
    >
      <Grid>
        <Cell wide={7} medium={12}>
          <View style={s.pick}>
            <Chip label="Day" active={of === "day"} onPress={() => pick("day")} />
            <Chip label="Week" active={of === "week"} onPress={() => pick("week")} />
            <View style={{ flex: 1 }} />
            <IconButton name="chevron-back" label={of === "day" ? "Day before" : "Week before"} onPress={() => step(-1)} />
            <Text style={s.when}>{full?.when ?? key}</Text>
            {latest ? <View style={{ width: 44 }} /> : <IconButton name="chevron-forward" label={of === "day" ? "Next day" : "Next week"} onPress={() => step(1)} />}
          </View>
          {shown ? (
            <RecapPlayer key={`${of}${key}${food}`} ref={player} recap={shown} />
          ) : (
            <Empty
              icon="film-outline"
              title={of === "day" ? "Nothing written down this day" : "Nothing written down this week"}
              body="Finish a workout or add what you ate, and it becomes a short story here."
              action={<Button label="Add food" icon="restaurant-outline" onPress={() => router.push("/log")} />}
            />
          )}
        </Cell>
        <Cell wide={5} medium={12}>
          {!shared && hasFood ? (
            <Section title="Share it" fill={false}>
              <Toggle label="Include food" hint="There is only food in this one, and it stays private unless you add it" on={false} onChange={setFood} />
            </Section>
          ) : null}
          {shared ? (
            <Section title="Share it" fill={false}>
              <RecapShare recap={shared} food={food === true} hasFood={hasFood} onFood={setFood} player={player} />
            </Section>
          ) : null}
          <Section title="When to show it" fill={false}>
            <RecapWhen />
          </Section>
        </Cell>
      </Grid>
    </Screen>
  );
}

const s = themedStyles(() => ({
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.lg },
  pick: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.md },
  when: { ...font.small, minWidth: 76, textAlign: "center", color: colors.text },
}));
