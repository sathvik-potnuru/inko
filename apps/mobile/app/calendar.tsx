import { addMonths, monthGrid, streak, trainedDays } from "@inko/shared";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { DayLog } from "../src/components/DayLog";
import { SetSheet, type SetSheetTarget } from "../src/components/SetSheet";
import { Toast } from "../src/components/Toast";
import { Button, Card, Heading, Page, Txt } from "../src/components/ui";
import { useLanguage } from "../src/language";
import { useStore } from "../src/store";
import { themed, useColors } from "../src/theme";

export default function Calendar() {
  const styles = useStyles();
  const colors = useColors();
  const { t, months, weekdays } = useLanguage();
  const monthName = (month: string) => `${months[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
  const { state, today } = useStore();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [picked, setPicked] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SetSheetTarget | null>(null);
  // Follows today until a day is picked, including past midnight.
  const day = picked ?? today;
  const days = trainedDays(state);
  const count = streak(state, today);
  const inMonth = [...days].filter((d) => d.startsWith(month)).length;
  const isLatest = month >= today.slice(0, 7);

  return (
    <Page footer={<Toast />}>
      <Heading large>{count === 0 ? t("start_streak") : t("streak", { n: count })}</Heading>
      <Card>
        <View style={styles.row}>
          <Arrow label={t("previous_month")} sign="‹" onPress={() => setMonth(addMonths(month, -1))} />
          <Heading>{monthName(month)}</Heading>
          <Arrow label={t("next_month")} sign="›" disabled={isLatest} onPress={() => setMonth(addMonths(month, 1))} />
        </View>
        <View style={styles.row}>
          {weekdays.map((l, i) => <View key={i} style={styles.cell}><Txt muted>{l}</Txt></View>)}
        </View>
        {monthGrid(month).map((week, i) => (
          <View key={i} style={styles.row}>
            {week.map((d, j) => {
              if (!d) return <View key={j} style={styles.cell} />;
              const done = days.has(d);
              return (
                <Pressable
                  key={d}
                  role="button"
                  aria-label={`${d}${done ? `, ${t("trained")}` : ""}`}
                  aria-selected={d === day}
                  disabled={d > today}
                  onPress={() => setPicked(d)}
                  style={[styles.cell, done && styles.done, d === day && styles.picked]}
                >
                  <Txt bold={done || d === today} style={{ color: done ? colors.onMark : d > today ? colors.faint : colors.text }}>
                    {Number(d.slice(8))}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        ))}
        <Txt muted>{t("days_this_month", { n: inMonth })}</Txt>
      </Card>

      <Heading>{day === today ? t("today") : `${Number(day.slice(8))} ${monthName(day.slice(0, 7))}`}</Heading>
      {days.has(day) ? <DayLog day={day} open={setSheet} /> : <Txt muted>{t("no_sets_day")}</Txt>}
      <Button label={t("add_to_day")} kind="plain" onPress={() => setSheet({ type: "add", day })} />
      {sheet ? <SetSheet target={sheet} onClose={() => setSheet(null)} /> : null}
    </Page>
  );
}

function Arrow({ label, sign, onPress, disabled }: { label: string; sign: string; onPress: () => void; disabled?: boolean }) {
  const styles = useStyles();
  return (
    <Pressable role="button" aria-label={label} disabled={disabled} onPress={onPress} style={[styles.arrow, disabled && { opacity: 0.25 }]}>
      <Txt bold style={{ fontSize: 28, lineHeight: 34 }}>{sign}</Txt>
    </Pressable>
  );
}

const useStyles = themed((colors) => ({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cell: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  done: { backgroundColor: colors.mark },
  picked: { borderWidth: 2.5, borderColor: colors.text },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
}));
