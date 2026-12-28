/** Picture cards side by side that open "show or tell Inko" for one thing each. */
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import type { Topic } from "../lib/scan";
import { equipmentArt, radius, scene, space, themedStyles } from "../theme";
import { ScanArt } from "./ScanArt";
import { Text } from "./Text";

const LABEL: Record<Topic, [string, string]> = {
  meal: ["Add a meal", "Photo or voice"],
  report: ["Body report", "Read from a photo"],
  machine: ["What's this machine?", "Take a photo of it"],
  routine: ["Say a routine", "Inko writes it down"],
};

export function ScanTiles({ topics }: { topics: readonly Topic[] }) {
  return (
    <View style={s.tiles}>
      {topics.map((t) => (
        <Tile key={t} topic={t} />
      ))}
    </View>
  );
}

function Tile({ topic }: { topic: Topic }) {
  const router = useRouter();
  const [over, setOver] = useState(false);
  const [title, hint] = LABEL[topic];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      onPress={() => router.push({ pathname: "/scan", params: { about: topic } })}
      onHoverIn={() => setOver(true)}
      onHoverOut={() => setOver(false)}
      style={({ pressed }) => [s.tile, pressed && { opacity: 0.8 }]}
    >
      <ScanArt topic={topic} height={118} over={over} />
      <View style={s.words}>
        <Text style={s.title}>{title}</Text>
        <Text style={s.hint}>{hint}</Text>
      </View>
    </Pressable>
  );
}

const s = themedStyles(() => ({
  tiles: { flexDirection: "row", gap: space.md, marginVertical: space.sm },
  tile: { flex: 1, borderRadius: radius.lg, overflow: "hidden", backgroundColor: equipmentArt.tile[1] },
  words: { paddingHorizontal: space.md, paddingBottom: space.lg, gap: 2 },
  title: { color: scene.text, fontSize: 16, lineHeight: 21, fontWeight: "800" },
  hint: { color: scene.muted, fontSize: 13, lineHeight: 18 },
}));
