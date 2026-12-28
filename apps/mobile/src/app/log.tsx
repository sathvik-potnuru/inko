/** Body and food for one day: type a number, change it, or clear it. Works offline. */
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { closeKeypad, KEYPAD_HEIGHT, openKeypad, useKeypadEditing, useKeypadOpen } from "../components/Keypad";
import { Text } from "../components/Text";
import { IconButton, Screen } from "../components/ui";
import { Cell, Grid, Section } from "../components/web/Grid";
import { BODY_FIELDS, clean, dayFrom, emptyDay, FIELDS, FOOD_FIELDS, shown, typed, unitOf, type DayField } from "../lib/dayLog";
import { formatDate, formatNumber } from "../lib/format";
import { dayKey } from "../lib/stats";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";

const ORDER: DayField[] = [...FOOD_FIELDS, ...BODY_FIELDS];

export default function DayLogPage() {
  const router = useRouter();
  const today = dayKey(new Date());
  const [day, setDay] = useState(today);
  const log = useStore((st) => st.days.find((d) => d.id === day)) ?? emptyDay(day);
  const days = useStore((st) => st.days);
  const unit = useStore((st) => st.profile.unit);
  const proteinGoal = useStore((st) => st.proteinGoal);
  const open = useKeypadOpen();
  useEffect(() => closeKeypad, []);

  const go = (by: number) => {
    closeKeypad();
    setDay(dayFrom(day, by));
  };
  const title = day === today ? "Today" : day === dayFrom(today, -1) ? "Yesterday" : formatDate(`${day}T12:00:00`);

  const edit = (field: DayField) => {
    const { label, max, step, decimal } = FIELDS[field];
    const value = useStore.getState().days.find((d) => d.id === day)?.[field] ?? null;
    // The last one written down before this day is a good place to start from.
    const before = (FOOD_FIELDS as readonly DayField[]).includes(field) ? null : (days.find((d) => d.id < day && d[field] !== null)?.[field] ?? null);
    const next = ORDER[ORDER.indexOf(field) + 1];
    openKeypad({
      key: field,
      title,
      label: `${label} · ${unitOf(field, unit)}`,
      value: value === null ? null : shown(field, value, unit),
      placeholder: before === null ? null : shown(field, before, unit),
      decimal,
      step,
      max: Math.floor(shown(field, max, unit)),
      nextLabel: next ? "Next" : "Done",
      onChange: (n) => useStore.getState().logDay(day, { [field]: n === null ? null : typed(field, n, unit) }),
      onNext: next ? () => edit(next) : undefined,
    });
  };
  const editGoal = () =>
    openKeypad({
      key: "goal",
      title: "Every day",
      label: "Protein goal · g",
      value: proteinGoal,
      placeholder: null,
      decimal: false,
      step: 5,
      max: FIELDS.proteinG.max,
      nextLabel: "Done",
      onChange: (n) => useStore.setState({ proteinGoal: clean("proteinG", n) || null }),
    });

  const row = (field: DayField) => {
    const value = log[field];
    return (
      <Row
        key={field}
        id={field}
        label={FIELDS[field].label}
        value={value === null ? null : `${formatNumber(shown(field, value, unit))} ${unitOf(field, unit)}`}
        onPress={() => edit(field)}
        onClear={() => {
          closeKeypad();
          useStore.getState().logDay(day, { [field]: null });
        }}
      />
    );
  };

  return (
    <Screen
      bottomSpace={open ? KEYPAD_HEIGHT + 40 : 140}
      header={
        <View style={s.top}>
          <IconButton name="chevron-back" label="Back" size={24} color={colors.text} onPress={() => (router.canGoBack() ? router.back() : router.replace("/progress"))} />
          <Text style={[font.title, { flex: 1 }]} accessibilityRole="header">
            Body and food
          </Text>
        </View>
      }
    >
      <View style={s.days}>
        <IconButton name="chevron-back" label="Day before" size={22} color={colors.text} onPress={() => go(-1)} />
        <Text style={s.day} accessibilityLiveRegion="polite">
          {title}
        </Text>
        <View style={day >= today && { opacity: 0 }} pointerEvents={day >= today ? "none" : "auto"} aria-hidden={day >= today}>
          <IconButton name="chevron-forward" label="Day after" size={22} color={colors.text} onPress={() => go(1)} />
        </View>
      </View>
      <Grid>
        <Cell wide={6} medium={6}>
          <Section title="Food" fill={false}>
            {FOOD_FIELDS.map(row)}
            <Row id="goal" label="Protein goal" value={proteinGoal ? `${proteinGoal} g a day` : null} onPress={editGoal} onClear={() => useStore.setState({ proteinGoal: null })} />
          </Section>
        </Cell>
        <Cell wide={6} medium={6}>
          <Section title="Body" fill={false}>
            {BODY_FIELDS.map(row)}
            <Text style={[font.small, { marginTop: space.sm }]}>Only you can see this page. Spaces never show it.</Text>
          </Section>
        </Cell>
      </Grid>
    </Screen>
  );
}

function Row({ id, label, value, onPress, onClear }: { id: string; label: string; value: string | null; onPress: () => void; onClear: () => void }) {
  const editing = useKeypadEditing(id);
  return (
    <View style={s.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value ?? "not written down"}`}
        onPress={onPress}
        style={({ pressed }) => [s.box, editing && { borderColor: colors.accent }, pressed && { opacity: 0.7 }]}
      >
        <Text style={[font.body, { flex: 1 }]}>{label}</Text>
        <Text style={[s.value, !value && { color: colors.textMuted }]}>{value ?? "Add"}</Text>
      </Pressable>
      {value ? <IconButton name="close" label={`Clear ${label.toLowerCase()}`} onPress={onClear} /> : null}
    </View>
  );
}

const s = themedStyles(() => ({
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.md },
  days: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, marginBottom: space.sm },
  day: { minWidth: 130, textAlign: "center", color: colors.text, fontSize: 17, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: space.xs, marginBottom: space.sm },
  box: { flex: 1, minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, borderRadius: radius.md, borderWidth: 1, borderColor: "transparent", backgroundColor: colors.cardRaised },
  value: { color: colors.text, fontSize: 17, fontWeight: "700", fontVariant: ["tabular-nums"] },
}));
