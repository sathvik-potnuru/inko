/** A small "Shoulder" warning next to an exercise that loads an injured part. */
import { View } from "react-native";
import { AREA_LABEL, injuriesHit } from "../lib/injuries";
import { useStore } from "../store";
import { colors, radius, themedStyles } from "../theme";
import { Text } from "./Text";
import { Icon } from "./ui";

/** @param inRow centres it beside other things in a row */
export function InjuryBadge({ exerciseId, inRow }: { exerciseId: string; inRow?: boolean }) {
  const injuries = useStore((s) => s.injuries);
  const hit = injuriesHit(exerciseId, injuries);
  if (hit.length === 0) return null;
  const names = hit.map((a) => AREA_LABEL[a]).join(", ");
  return (
    <View style={[s.badge, inRow && { alignSelf: "center" }]} accessibilityLabel={`Careful: loads your ${names.toLowerCase()}`}>
      <Icon name="warning-outline" size={13} color={colors.warmup} />
      <Text style={s.text} numberOfLines={1}>
        {names}
      </Text>
    </View>
  );
}

const s = themedStyles(() => ({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.warmup,
  },
  text: { color: colors.warmup, fontSize: 12, fontWeight: "600" },
}));
