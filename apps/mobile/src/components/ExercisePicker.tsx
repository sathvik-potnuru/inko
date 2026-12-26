import { searchExercises, type Exercise } from "@inko/shared";
import { useMemo, useState } from "react";
import { FlatList, Pressable, TextInput } from "react-native";
import { useStore } from "../store";
import { fonts, themed, useColors } from "../theme";
import { Txt } from "./ui";

/** Search, with the exercises this person used most recently at the top. */
export function ExercisePicker({ onPick }: { onPick: (id: string) => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { state } = useStore();
  const [query, setQuery] = useState("");
  const list = useMemo(() => {
    const found = searchExercises(query);
    if (query.trim()) return found;
    const recent = [...new Set(state.sets.map((s) => s.exercise_id).reverse())];
    const place = (e: Exercise) => (recent.includes(e.id) ? recent.indexOf(e.id) : recent.length);
    return [...found].sort((a, b) => place(a) - place(b));
  }, [query, state.sets]);

  return (
    <>
      <TextInput
        aria-label="Search exercises"
        placeholder="Search, such as bench or legs"
        placeholderTextColor={colors.muted}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        style={styles.search}
      />
      <FlatList
        data={list}
        keyExtractor={(e) => e.id}
        keyboardShouldPersistTaps="handled"
        style={styles.list}
        ListEmptyComponent={<Txt muted>No exercise by that name. Try a shorter word.</Txt>}
        renderItem={({ item }) => (
          <Pressable role="button" onPress={() => onPick(item.id)} style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}>
            <Txt bold style={{ flex: 1 }}>{item.name}</Txt>
            <Txt muted style={{ textTransform: "capitalize" }}>{item.muscleGroup}</Txt>
          </Pressable>
        )}
      />
    </>
  );
}

const useStyles = themed((colors) => ({
  search: { height: 52, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 16, fontFamily: fonts.regular, fontSize: 17, color: colors.text },
  list: { height: 380, flexShrink: 1 },
  item: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: 1, borderColor: colors.line },
}));
