/**
 * Show or tell Inko: a meal, a body report, a gym machine or a new routine. Without
 * ?about it's a board of the four. Nothing is saved until the person has looked at it.
 */
import type { MachineResult, ReportResult } from "@inko/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { EquipmentBadge } from "../components/ExerciseDemo";
import { PinBoard, type Pin } from "../components/PinBoard";
import { ScanArt } from "../components/ScanArt";
import { Text, TextInput } from "../components/Text";
import { Button, Icon, IconButton, Screen } from "../components/ui";
import { Cell, Grid } from "../components/web/Grid";
import { adding, FIELDS, shown, unitOf, type DayField } from "../lib/dayLog";
import { exerciseById, MUSCLE_LABEL } from "../lib/exercises";
import { formatNumber } from "../lib/format";
import { stationById, stationOf } from "../lib/gymFloor";
import { hasCamera, pickPhotos, shrinkPhoto, takePhoto, type PlanFile } from "../lib/pickFile";
import { planFileType } from "../lib/planFile";
import { buzz, notify } from "../lib/platform";
import { changeFood, dayFromReport, foodsFrom, mealTotal, problemText, routineFrom, TOPICS, type Food, type Topic } from "../lib/scan";
import { dayKey } from "../lib/stats";
import { useClipRecorder } from "../lib/useClipRecorder";
import { useFileDrop } from "../lib/useFileDrop";
import { sendMeal, sendPhoto, sendRoutine, voiceAvailable, type ScanReply, type Words } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, equipmentArt, font, radius, scene, space, themedStyles } from "../theme";

/** Enough to read a report's small print, and quick to send. */
const PHOTO_WIDTH = 1600;

const ABOUT: Record<Topic, { title: string; pin: string; text: string; words?: { hint: string } }> = {
  meal: { title: "What's on your plate?", pin: "Your meal", text: "Get calories and protein from a photo, or just say what you ate.", words: { hint: "2 rotis, dal and a glass of milk" } },
  report: { title: "Read your body report", pin: "Your body report", text: "Weight, body fat and muscle, copied from a printed report or a scale." },
  machine: { title: "Which machine is this?", pin: "A gym machine", text: "Learn its name, what it's for and how to use it." },
  routine: { title: "Say your routine", pin: "A new routine", text: "Name it and list the exercises. Inko writes it down for you.", words: { hint: "Push 2 with bench press 4 sets of 8, dips and lateral raise" } },
};

type Found = { topic: "meal"; foods: Food[]; heard?: string } | { topic: "report"; report: ReportResult } | { topic: "machine"; machine: MachineResult };

export default function Scan() {
  const { about } = useLocalSearchParams<{ about?: string }>();
  const topic = TOPICS.find((t) => t === about);
  // A new key, so one topic's answer never shows under another.
  return topic ? <OneTopic key={topic} topic={topic} /> : <Board />;
}

function Header({ title }: { title: string }) {
  const router = useRouter();
  return (
    <View style={s.top}>
      <IconButton name="chevron-back" label="Back" size={24} color={colors.text} onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <Text style={[font.title, { flex: 1 }]} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

/** Different heights, so it looks pinned up and not like a table. */
const HEIGHTS: Record<Topic, number> = { meal: 210, report: 170, machine: 180, routine: 220 };

function Board() {
  const router = useRouter();
  const pins: Pin[] = TOPICS.map((topic) => ({
    id: topic,
    tone: "picture",
    picture: { height: HEIGHTS[topic], draw: (_, h, over) => <ScanArt topic={topic} height={h} over={over} /> },
    press: { label: `${ABOUT[topic].pin}. ${ABOUT[topic].text}`, onPress: () => router.push({ pathname: "/scan", params: { about: topic } }) },
    view: (
      <View style={s.pin}>
        <Text style={s.pinTitle}>{ABOUT[topic].pin}</Text>
        <Text style={s.pinText}>{ABOUT[topic].text}</Text>
      </View>
    ),
  }));
  return (
    <Screen header={<Header title="Show Inko" />}>
      <PinBoard scrolls most={4} pins={pins} />
    </Screen>
  );
}

function OneTopic({ topic }: { topic: Topic }) {
  const router = useRouter();
  const { title, text, words } = ABOUT[topic];
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [typed, setTyped] = useState("");
  const waiting = useRef<AbortController | null>(null);
  useEffect(() => () => waiting.current?.abort(), []);

  const run = async <T,>(ask: (stop: AbortSignal) => Promise<ScanReply<T>>, use: (result: T) => void) => {
    const stop = new AbortController();
    waiting.current = stop;
    setProblem(null);
    setFound(null);
    setBusy(true);
    const reply = await ask(stop.signal).catch((): ScanReply<T> => ({ ok: false, code: "bad_file" }));
    if (waiting.current === stop) setBusy(false);
    if (stop.signal.aborted) return;
    buzz(reply.ok ? "success" : "warning");
    if (reply.ok) use(reply.result);
    else setProblem(`${reply.heard ? `“${reply.heard}” ` : ""}${problemText(reply.code, topic)}`);
  };

  const photo = (uri: string) => {
    if (topic === "meal") void run((stop) => sendPhoto("meal", uri, stop), (r) => setFound({ topic, foods: foodsFrom(r.items) }));
    if (topic === "report") void run((stop) => sendPhoto("report", uri, stop), (report) => setFound({ topic, report }));
    if (topic === "machine") void run((stop) => sendPhoto("machine", uri, stop), (machine) => setFound({ topic, machine }));
  };
  const say = (said: Words) => {
    if (topic === "meal") void run((stop) => sendMeal(said, stop), (r) => setFound({ topic, foods: foodsFrom(r.items), heard: r.heard }));
    if (topic === "routine") {
      const { unit, defaultRestSeconds } = useStore.getState().profile;
      void run(
        (stop) => sendRoutine(said, unit, stop),
        (r) => {
          const { routine, unknown } = routineFrom(r, defaultRestSeconds);
          if (routine.exercises.length === 0) return setProblem(`“${r.heard}” ${problemText("not_found", "routine")}`);
          useStore.setState({ routineDraft: routine });
          router.replace("/routine/new");
          if (unknown.length) notify("Add the rest by hand", `Inko didn't recognise ${unknown.map((u) => `"${u}"`).join(", ")}.`);
        },
      );
    }
  };
  const recorder = useClipRecorder((clip) => say({ clip }), setProblem);
  const recording = recorder.state === "recording";

  const pick = async (get: () => Promise<string | null | undefined>) => {
    setProblem(null);
    try {
      const uri = await get();
      if (uri === "denied") return notify("Camera is off", "Allow the camera for Inko in your phone's settings, or choose a photo instead.");
      if (uri) photo(uri);
    } catch {
      setProblem(problemText("bad_file", topic));
    }
  };
  const dropped = async (file: PlanFile) => {
    if (planFileType(file.name, file.mimeType) !== "jpg") return setProblem(problemText("bad_file", topic));
    await pick(() => shrinkPhoto(file.uri, PHOTO_WIDTH));
  };
  const takesPhotos = topic !== "routine";
  const held = useFileDrop((file) => void dropped(file), voiceAvailable && takesPhotos && !busy);
  const again = () => setFound(null);

  return (
    <Screen header={<Header title={title} />}>
      <Grid>
        <Cell wide={found ? 5 : 12} medium={12}>
          <View style={[s.hero, held && { borderColor: scene.ball }]}>
            <ScanArt topic={topic} height={found ? 170 : 260} over={held} reading={busy} />
{/* Once there's an answer, it should be the first thing to read. */}
            {found && !held && !recording ? null : (
            <Text style={s.heroText} accessibilityLiveRegion="polite">
              {held ? "Drop it here" : busy ? "Looking at it…" : recording ? `Speak now, like "${words?.hint}". Then tap Done.` : text}
            </Text>
            )}
            {!voiceAvailable ? <Text style={s.pinText}>Inko's server isn't set up here, so enter it by hand.</Text> : null}
            {voiceAvailable && busy ? <Button label="Cancel" onPress={() => waiting.current?.abort()} /> : null}
            {voiceAvailable && !busy ? (
              <View style={s.actions}>
                {takesPhotos && !recording && hasCamera ? <Button variant={found ? "secondary" : "primary"} icon="camera-outline" label="Take a photo" onPress={() => void pick(() => takePhoto(PHOTO_WIDTH))} /> : null}
                {takesPhotos && !recording ? (
                  <Button variant={hasCamera || found ? "secondary" : "primary"} icon="image-outline" label={found ? "Another photo" : "Choose a photo"} onPress={() => void pick(async () => (await pickPhotos(1, PHOTO_WIDTH))[0])} />
                ) : null}
                {words ? (
                  <Button
                    variant={topic === "routine" || recording ? "primary" : "secondary"}
                    icon={recording ? "stop" : "mic"}
                    label={recording ? "Done" : recorder.state === "idle" ? "Say it" : "Wait…"}
                    disabled={recorder.state === "opening" || recorder.state === "closing"}
                    onPress={() => {
                      setProblem(null);
                      void (recording ? recorder.stop() : recorder.start());
                    }}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
          {problem ? (
            <View style={s.problem} accessibilityLiveRegion="polite">
              <Icon name="alert-circle-outline" size={20} color={colors.danger} />
              <Text style={[font.body, { flex: 1 }]}>{problem}</Text>
            </View>
          ) : null}
          {voiceAvailable && words && !busy && !recording ? (
            <View style={s.typing}>
              <TextInput
                value={typed}
                onChangeText={setTyped}
                placeholder={topic === "meal" ? "Or type what you ate" : "Or type your routine"}
                placeholderTextColor={colors.textFaint}
                accessibilityLabel={topic === "meal" ? "What you ate" : "Your routine"}
                maxLength={500}
                onSubmitEditing={() => typed.trim() && say({ text: typed.trim() })}
                style={s.input}
              />
              <Button label="Read it" disabled={!typed.trim()} onPress={() => say({ text: typed.trim() })} />
            </View>
          ) : null}
          {voiceAvailable && !found ? (
            <Text style={font.small}>
              {takesPhotos ? `Your photo${words ? " or words are" : " is"} sent to Sarvam AI to be read. Inko doesn't keep ${words ? "them" : "it"}.` : "Your words are sent to Sarvam AI to be understood. You check the routine before it's saved."}
            </Text>
          ) : null}
          {!found && !busy ? <Button small variant="ghost" label="See everything Inko can read" onPress={() => router.push("/scan")} style={{ alignSelf: "center" }} /> : null}
        </Cell>
        {found ? (
          <Cell wide={7} medium={12}>
            {found.topic === "meal" ? <Meal foods={found.foods} heard={found.heard} onChange={(foods) => (foods.length ? setFound({ ...found, foods }) : again())} /> : null}
            {found.topic === "report" ? <Report report={found.report} /> : null}
            {found.topic === "machine" ? <Machine machine={found.machine} /> : null}
          </Cell>
        ) : null}
      </Grid>
    </Screen>
  );
}

const saved = (router: ReturnType<typeof useRouter>) => (router.canGoBack() ? router.back() : router.replace("/progress"));

function Meal({ foods, heard, onChange }: { foods: Food[]; heard?: string; onChange: (foods: Food[]) => void }) {
  const router = useRouter();
  const { low, high, kcal, protein } = mealTotal(foods);
  const save = () => {
    const today = dayKey(new Date());
    const store = useStore.getState();
    store.logDay(today, adding(store.days, today, { energyKcal: kcal, proteinG: protein }));
    buzz("success");
    saved(router);
  };
  return (
    <View style={s.card}>
      {heard ? <Text style={font.small}>“{heard}”</Text> : null}
      <View style={s.totals}>
        <View style={{ flexGrow: 1 }}>
          <Text style={font.display}>{formatNumber(kcal)}</Text>
          <Text style={font.small}>
            kcal, likely {formatNumber(low)} to {formatNumber(high)}
          </Text>
        </View>
        <View>
          <Text style={font.display}>{protein} g</Text>
          <Text style={font.small}>protein</Text>
        </View>
      </View>
      {foods.map((f) => (
        <View key={f.id} style={s.food}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={s.name}>{f.name}</Text>
            <Text style={font.small}>
              {[f.amount, f.times !== 1 ? `× ${f.times}` : "", `${formatNumber(Math.round(((f.kcal_low + f.kcal_high) / 2) * f.times))} kcal`, `${Math.round(f.protein_g * f.times)} g protein`].filter(Boolean).join(" · ")}
            </Text>
          </View>
          <IconButton name="remove" label={`Less ${f.name}`} color={colors.text} onPress={() => onChange(changeFood(foods, f.id, -0.5))} />
          <IconButton name="add" label={`More ${f.name}`} color={colors.text} onPress={() => onChange(changeFood(foods, f.id, 0.5))} />
        </View>
      ))}
      <Text style={font.small}>These are estimates. Oil and sugar can't be seen in a photo.</Text>
      <Button variant="primary" label="Add to today" icon="checkmark" onPress={save} />
    </View>
  );
}

function Report({ report }: { report: ReportResult }) {
  const router = useRouter();
  const unit = useStore((st) => st.profile.unit);
  const [found, setFound] = useState(() => dayFromReport(report));
  const fields = Object.entries(found) as [DayField, number][];
  const save = () => {
    useStore.getState().logDay(dayKey(new Date()), found);
    buzz("success");
    saved(router);
  };
  return (
    <View style={s.card}>
      <Text style={font.small}>Check these against your report. Take out any that are wrong.</Text>
      {fields.map(([field, value]) => (
        <View key={field} style={s.food}>
          <Text style={[s.name, { flex: 1 }]}>{FIELDS[field].label}</Text>
          <Text style={s.number}>
            {formatNumber(shown(field, value, unit))} {unitOf(field, unit)}
          </Text>
          <IconButton name="close" label={`Take out ${FIELDS[field].label.toLowerCase()}`} onPress={() => setFound(({ [field]: _, ...rest }) => rest)} />
        </View>
      ))}
      <Text style={font.small}>Saved for today. Only you can see it. You can change any number afterwards in Body and food.</Text>
      <Button variant="primary" label="Save these" icon="checkmark" disabled={fields.length === 0} onPress={save} />
    </View>
  );
}

function Machine({ machine }: { machine: MachineResult }) {
  const router = useRouter();
  const place = machine.exercise_ids[0] ? stationById(stationOf(machine.exercise_ids[0]) ?? undefined) : null;
  return (
    <View style={s.card}>
      <View style={{ gap: 4 }}>
        <Text style={font.small}>{machine.sure ? "This looks like a" : "Inko isn't sure, but it may be a"}</Text>
        <Text style={s.machine} accessibilityRole="header">
          {machine.name}
        </Text>
      </View>
      {machine.exercise_ids.map((id) => {
        const e = exerciseById(id);
        return (
          <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${e.name}, how to do it`} onPress={() => router.push(`/exercise/${id}`)} style={({ pressed }) => [s.food, pressed && { opacity: 0.7 }]}>
            <EquipmentBadge exerciseId={id} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.name}>{e.name}</Text>
              <Text style={font.small}>{MUSCLE_LABEL[e.muscleGroup]} · See how to do it</Text>
            </View>
            <Icon name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        );
      })}
      {machine.exercise_ids.length === 0 ? <Text style={font.body}>Inko has no exercise for it yet. You can add your own in the exercise library.</Text> : null}
      <Text style={font.small}>{machine.sure ? "Inko can be wrong. Check the label on the machine." : "Check the label on the machine, or ask someone at the gym."}</Text>
      {place ? <Button label={`How to use ${place.name}`} onPress={() => router.push(`/equipment/${place.id}`)} /> : null}
    </View>
  );
}

const s = themedStyles(() => ({
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.md },
  pin: { padding: space.lg, paddingTop: 0, gap: 4 },
  pinTitle: { color: scene.text, fontSize: 18, lineHeight: 24, fontWeight: "800" },
  pinText: { color: scene.muted, fontSize: 13, lineHeight: 19 },
  hero: { alignItems: "stretch", gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: 2, borderColor: "transparent", backgroundColor: equipmentArt.tile[1], marginBottom: space.sm },
  heroText: { color: scene.text, fontSize: 16, lineHeight: 23, fontWeight: "600", textAlign: "center" },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: space.sm },
  problem: { flexDirection: "row", gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: colors.card, marginBottom: space.sm },
  typing: { flexDirection: "row", alignItems: "center", gap: space.sm, marginBottom: space.sm },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingHorizontal: space.lg, borderRadius: radius.md, backgroundColor: colors.card, color: colors.text, fontSize: 15 },
  card: { gap: space.md, padding: 20, borderRadius: radius.lg, backgroundColor: colors.card },
  totals: { flexDirection: "row", flexWrap: "wrap", gap: space.lg },
  food: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.sm },
  name: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: "700" },
  number: { color: colors.text, fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] },
  machine: { color: colors.text, fontSize: 26, lineHeight: 34, fontWeight: "800" },
}));
