/** On Train, for someone without a plan: one routine to do today, and why. */
import { View } from "react-native";
import { useLayout } from "../lib/layout";
import { suggestToday } from "../lib/today";
import { useStartWorkout } from "../lib/useStartWorkout";
import { useStore } from "../store";
import { colors, font, plate, space, themedStyles } from "../theme";
import { Text } from "./Text";
import { Button, SectionTitle } from "./ui";
import { Section } from "./web/Grid";

export function TodayCard() {
  const app = useLayout() === "app";
  const start = useStartWorkout();
  const planned = useStore((st) => st.plan !== null);
  const going = useStore((st) => st.active !== null);
  const routines = useStore((st) => st.routines);
  const workouts = useStore((st) => st.workouts);
  const injuries = useStore((st) => st.injuries);
  if (planned || going) return null;
  const it = suggestToday(routines, workouts, injuries);
  if (!it) return null;

  const title = it.doneToday ? "Next time" : "Train today";
  const body = (
    <View style={{ gap: space.xs }}>
      <Text style={s.name}>{it.routine.name}</Text>
      <Text style={font.small}>{it.reason}</Text>
      <Button
        label={it.doneToday ? `Start ${it.routine.name} anyway` : `Start ${it.routine.name}`}
        icon="play"
        variant={it.doneToday ? "secondary" : "primary"}
        onPress={() => start(it.routine.id, it.leftOut.length > 0)}
        style={{ marginTop: space.md }}
      />
    </View>
  );
  return app ? (
    <View>
      <SectionTitle>{title}</SectionTitle>
      {body}
    </View>
  ) : (
    <Section title={title} fill={false}>
      {body}
    </Section>
  );
}

const s = themedStyles(() => ({ name: { color: colors.text, ...plate, fontSize: 48, lineHeight: 50 } }));
