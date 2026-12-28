/**
 * A plan to train with. It has three steps on one page: a board to upload one or
 * pick a ready-made week, a look through it, then the plan with any day to start.
 */
import { MAX_PLAN_MB, MAX_PLAN_PAGES } from "@inko/shared";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { ActivityIndicator, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EquipmentBadge } from "../components/ExerciseDemo";
import { InjuryBadge } from "../components/InjuryBadge";
import { closeKeypad } from "../components/Keypad";
import { ScrollIntoViewContext, SetRows } from "../components/SetRows";
import { PinBoard, type Pin } from "../components/PinBoard";
import { PlanFigure, UploadArt } from "../components/PlanPictures";
import { Text } from "../components/Text";
import { Button, Chip, Icon, IconButton, usePageStyle } from "../components/ui";
import { useKeypadScroll } from "../components/useKeypadScroll";
import { Cell, Grid } from "../components/web/Grid";
import { showDialog } from "../components/Dialog";
import { exerciseById, MUSCLE_LABEL } from "../lib/exercises";
import { goalText, hasGoal } from "../lib/goals";
import { useLayout } from "../lib/layout";
import { hasCamera, pickPhotos, pickPlanFile, PLAN_WIDTH, shrinkPhoto, takePhoto, type PlanFile } from "../lib/pickFile";
import { dayTitle, planFrom, todaysDay, unclearIn, weeksOf, type Plan, type PlanDay, type PlanExercise } from "../lib/plan";
import { checkPlanFile, planFileType, sizeText, tooBig, wrongKind, type PlanFileType } from "../lib/planFile";
import { isReadyMade, isUntouched, musclesOf, planFromReady, READY_PLANS, type ReadyPlan } from "../lib/readyPlans";
import { confirm, notify } from "../lib/platform";
import { readClip } from "../lib/readClip";
import { useStartPlanDay } from "../lib/useStartWorkout";
import { canDrop, useFileDrop } from "../lib/useFileDrop";
import { sendPlan, voiceAvailable, type PlanReply } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, darkMuscles, font, MAX_PAGE, muscleColors, radius, scene, space, themedStyles } from "../theme";

type Problem = Extract<PlanReply, { ok: false }>["code"];

const PROBLEMS: Record<Problem, string> = {
  bad_file: "Inko couldn't open that file. Use a clear photo, or a PDF or Word file without a password.",
  no_plan: "Inko found no exercises in it. Check that the names, sets and reps can be seen clearly.",
  too_long: `That file is too big. Use up to ${MAX_PLAN_PAGES} pages and ${MAX_PLAN_MB} MB.`,
  daily_limit: "The upload limit is reached for now. Try again another day, or add your goals by hand.",
  login_required: "Sign in again in Me, then upload it once more.",
  sarvam_busy: "Reading it took too long. Try again in a minute.",
  offline: "Inko's server couldn't be reached. Check your internet and try again.",
  voice_unavailable: "Reading files isn't working right now. You can add your goals by hand.",
  bad_request: "Something went wrong with that file. Try another one.",
  no_speech: "Something went wrong with that file. Try another one.",
  not_understood: "Something went wrong with that file. Try another one.",
};

export default function PlanPage() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pageStyle = usePageStyle();
  const plan = useStore((s) => s.plan);
  const draft = useStore((s) => s.planDraft);
  const [replacing, setReplacing] = useState(false);
  const close = () => (router.canGoBack() ? router.back() : router.replace("/train"));
  const dropDraft = () => useStore.getState().setPlanDraft(null);
  /** A ready-made plan goes back to the board, so people can look at several. */
  const back = () => {
    if (draft && isReadyMade(draft)) return isUntouched(draft) ? dropDraft() : askToDrop(draft);
    if (!draft && replacing) return setReplacing(false);
    close();
  };
  const uploading = !draft && (!plan || replacing);

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton name="chevron-back" label="Back" onPress={back} size={24} color={colors.text} />
        <Text style={[font.heading, { flex: 1 }]} accessibilityRole="header" numberOfLines={1}>
          {draft ? (isReadyMade(draft) ? draft.title : "Check your plan") : uploading ? "Pick your plan" : plan!.title}
        </Text>
      </View>
      {draft ? <Check draft={draft} onSaved={() => setReplacing(false)} /> : uploading ? <Board /> : <Overview plan={plan!} onReplace={() => setReplacing(true)} />}
    </View>
  );
}

function askToDrop(draft: Plan) {
  const lost = isReadyMade(draft) ? "Your changes to it will be lost." : "You'd have to upload the file again.";
  confirm("Throw this away?", lost, "Throw away", () => useStore.getState().setPlanDraft(null), { cancelLabel: "Keep checking" });
}

interface Chosen {
  uri: string;
  type: PlanFileType;
  name: string;
  size?: number;
}

const DAY_LETTERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** A ready-made week as a poster: one row a day, with the colours of the muscles it trains. */
function Poster({ plan }: { plan: ReadyPlan }) {
  return (
    <View style={s.poster}>
      <View style={{ gap: 2 }}>
        <Text style={s.posterTitle}>{plan.title}</Text>
        <Text style={s.posterText}>{plan.suits}</Text>
      </View>
      <View style={{ gap: 6 }}>
        {plan.days.map((d) => (
          <View key={d.weekday} style={s.posterDay}>
            <Text style={s.posterWeekday}>{DAY_LETTERS[d.weekday]}</Text>
            <Text style={s.posterLabel} numberOfLines={1}>
              {d.label}
            </Text>
            {musclesOf(d).map((m) => (
              <View key={m} style={[s.posterDot, { backgroundColor: darkMuscles[m] }]} />
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

/** The quickest way in: drop any file Inko reads, or tap to choose one. */
function UploadCard({ held, onPress }: { held: boolean; onPress: () => void }) {
  const [over, setOver] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Upload your plan. Photo, PDF or Word file, up to ${MAX_PLAN_PAGES} pages and ${MAX_PLAN_MB} MB`}
      onPress={onPress}
      onHoverIn={() => setOver(true)}
      onHoverOut={() => setOver(false)}
      style={({ pressed }) => [s.drop, (over || held) && { borderColor: colors.accent }, pressed && { opacity: 0.8 }]}
    >
      <UploadArt size={96} over={over || held} />
      <Text style={font.heading}>{held ? "Drop it here" : "Upload your plan"}</Text>
      <Text style={[font.body, { textAlign: "center" }]}>
        {canDrop ? "Drag and drop a file here, or " : "Tap to "}
        <Text style={s.link}>{canDrop ? "click to choose" : "choose a file"}</Text>
      </Text>
      <Text style={[font.small, { textAlign: "center" }]}>
        Photo, PDF or Word (.docx), up to {MAX_PLAN_PAGES} pages and {MAX_PLAN_MB} MB
      </Text>
    </Pressable>
  );
}

function Board() {
  const [busy, setBusy] = useState<"checking" | "reading" | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const waiting = useRef<AbortController | null>(null);
  useEffect(() => () => waiting.current?.abort(), []);

  /** Checks the file on this device, then asks. Nothing is sent, and no credits are used, until the person says yes. */
  const choose = async (pick: () => Promise<Chosen | null>) => {
    setProblem(null);
    try {
      const chosen = await pick();
      if (!chosen) return;
      const big = tooBig(chosen.size ?? 0);
      if (big && !big.ok) return setProblem(big.problem);
      setBusy("checking");
      const file = await readClip(chosen.uri);
      const check = await checkPlanFile(file, chosen.type);
      if (!check.ok) return setProblem(check.problem);
      // Word decides where pages end only when it opens the file, so for that it's an estimate.
      const pages = chosen.type === "jpg" ? "" : ` · ${chosen.type === "docx" ? "about " : ""}${check.pages} ${check.pages === 1 ? "page" : "pages"}`;
      showDialog({
        title: `Read this ${{ jpg: "photo", pdf: "PDF", docx: "Word file" }[chosen.type]}?`,
        message: `${chosen.name}${pages} · ${sizeText(check.size)}\n\nIt uses one of your uploads for today.`,
        buttons: [{ label: "Read it", tone: "primary", onPress: () => void read(file, chosen.type) }, { label: "Cancel" }],
      });
    } catch {
      setProblem(PROBLEMS.bad_file);
    } finally {
      setBusy(null);
    }
  };
  const read = async (file: Blob, type: Chosen["type"]) => {
    const stop = new AbortController();
    waiting.current = stop;
    setBusy("reading");
    const reply = await sendPlan(file, type, stop.signal);
    setBusy(null);
    if (stop.signal.aborted) return;
    if (reply.ok) useStore.getState().setPlanDraft(planFrom(reply.result));
    else setProblem(PROBLEMS[reply.code]);
  };
  const photo = async (): Promise<Chosen | null> => {
    const [uri] = await pickPhotos(1, PLAN_WIDTH);
    return uri ? { uri, type: "jpg", name: "Your photo" } : null;
  };
  const camera = async (): Promise<Chosen | null> => {
    const uri = await takePhoto(PLAN_WIDTH);
    if (uri === "denied") notify("Camera is off", "Allow the camera for Inko in your phone's settings, or choose a photo instead.");
    return uri && uri !== "denied" ? { uri, type: "jpg", name: "Your photo" } : null;
  };
  /** Any file, chosen or dropped. Photos are made smaller, like the ones from the library. */
  const fromFile = async (file: PlanFile | null): Promise<Chosen | null> => {
    if (!file) return null;
    const type = planFileType(file.name, file.mimeType);
    if (!type) {
      setProblem(wrongKind(file.name));
      return null;
    }
    return type === "jpg" ? { uri: await shrinkPhoto(file.uri, PLAN_WIDTH), type, name: file.name } : { ...file, type };
  };
  const held = useFileDrop((file) => void choose(() => fromFile(file)), voiceAvailable && !busy);

  // The message is at the top, and the pin that was tapped may be far below it.
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (problem) page.current?.scrollTo({ y: 0, animated: true });
  }, [problem]);

  const posters: Pin[] = READY_PLANS.map((plan) => ({
    id: plan.id,
    tone: "picture",
    picture: { height: 150, draw: (_, h, over) => <PlanFigure exerciseId={plan.figure} height={h} over={over} /> },
    press: {
      label: `${plan.title}, ${plan.days.length} days a week. ${plan.suits}`,
      onPress: () => useStore.getState().setPlanDraft(planFromReady(plan)),
    },
    view: <Poster plan={plan} />,
  }));

  if (busy) {
    return (
      <View style={s.reading} accessibilityLiveRegion="polite">
        <ActivityIndicator size="large" color={colors.accent} />
        <Text style={font.heading}>{busy === "checking" ? "Checking the file" : "Reading your plan"}</Text>
        {busy === "reading" ? (
          <>
            <Text style={[font.small, { textAlign: "center" }]}>This can take up to a minute. Keep this page open.</Text>
            <Button label="Cancel" variant="ghost" onPress={() => waiting.current?.abort()} />
          </>
        ) : null}
      </View>
    );
  }
  return (
    <ScrollView ref={page} contentContainerStyle={s.boards}>
      {problem ? (
        <View style={s.problem} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size={20} color={colors.danger} />
          <Text style={[font.body, { flex: 1 }]}>{problem}</Text>
        </View>
      ) : null}
      {voiceAvailable ? (
        <View style={{ gap: space.md }}>
          <View style={{ gap: 2 }}>
            <Text style={s.day} accessibilityRole="header">
              Upload yours
            </Text>
            <Text style={font.small}>Inko reads it and sets the day's goals. You check everything first.</Text>
          </View>
          <UploadCard held={held} onPress={() => void choose(async () => fromFile(await pickPlanFile()))} />
          {hasCamera ? (
            <View style={s.photoButtons}>
              <Button icon="camera-outline" label="Take a photo" onPress={() => void choose(camera)} />
              <Button icon="image-outline" label="Choose a photo" onPress={() => void choose(photo)} />
            </View>
          ) : null}
          <Text style={font.small}>
            The file is sent to Sarvam AI to be read, and Sarvam keeps it for up to 8 days. Inko doesn't keep the file, so leave out
            pages with personal or medical details.
          </Text>
        </View>
      ) : null}
      <View style={{ gap: space.md }}>
        <View style={{ gap: 2 }}>
          <Text style={s.day} accessibilityRole="header">
            {voiceAvailable ? "Or pick a ready-made week" : "Pick a ready-made week"}
          </Text>
          <Text style={font.small}>Change any exercise, set or rep before you start. General plans, not personal coaching.</Text>
        </View>
        <PinBoard scrolls most={3} pins={posters} />
        <View style={s.key}>
          {Object.entries(MUSCLE_LABEL).map(([m, label]) => (
            <View key={m} style={s.keyItem}>
              <View style={[s.posterDot, { backgroundColor: muscleColors[m] }]} />
              <Text style={font.small}>{label}</Text>
            </View>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

/** Choosing one day out of many. Weeks get their own row, so a long roadmap stays short. */
function DayPicker({ plan, day, onDay, mark }: { plan: Plan; day: PlanDay; onDay: (id: string) => void; mark?: (day: PlanDay) => string }) {
  const weeks = weeksOf(plan);
  if (plan.days.length < 2) return null;
  const many = weeks.length > 1;
  return (
    <View style={{ gap: space.sm }}>
      {many ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {weeks.map((w) => (
            <Chip key={w} label={`Week ${w}`} active={day.week === w} onPress={() => onDay(plan.days.find((d) => d.week === w)!.id)} />
          ))}
        </ScrollView>
      ) : null}
      <View style={s.chips}>
        {plan.days
          .filter((d) => !many || d.week === day.week)
          .map((d) => (
            <Chip key={d.id} label={dayTitle(d, plan, false) + (mark?.(d) ?? "")} active={d.id === day.id} onPress={() => onDay(d.id)} />
          ))}
      </View>
    </View>
  );
}

/** What Inko read. Every number can be changed, and lines it wasn't sure about ask for an exercise. */
function Check({ draft, onSaved }: { draft: Plan; onSaved: () => void }) {
  const router = useRouter();
  const start = useStartPlanDay();
  const layout = useLayout();
  const unit = useStore((s) => s.profile.unit);
  const update = useStore((s) => s.updatePlanDraft);
  const keypad = useKeypadScroll(48);
  const [dayId, setDayId] = useState(() => (todaysDay(draft, []) ?? { day: draft.days[0]! }).day.id);
  const day = draft.days.find((d) => d.id === dayId) ?? draft.days[0]!;
  const readyMade = isReadyMade(draft);
  const unclear = draft.days.reduce((n, d) => n + unclearIn(d), 0);
  const ready = day.exercises.length - unclearIn(day);
  const anyReady = draft.days.some((d) => d.exercises.length > unclearIn(d));

  const edit = (id: string, fn: (e: PlanExercise) => PlanExercise | null) =>
    update((p) => ({ ...p, days: p.days.map((d) => ({ ...d, exercises: d.exercises.flatMap((e) => (e.id === id ? (fn(e) ?? []) : e)) })) }));

  const save = (then?: () => void) => {
    closeKeypad();
    const go = () => {
      useStore.getState().savePlan();
      onSaved();
      then?.();
    };
    if (unclear === 0) return go();
    showDialog({
      title: unclear === 1 ? "One line has no exercise" : `${unclear} lines have no exercise`,
      message: "Choose an exercise for them, or go on without them.",
      buttons: [{ label: "Leave them out", onPress: go }, { label: "Keep checking", tone: "primary" }],
    });
  };

  return (
    <ScrollView
      ref={keypad.ref}
      onScroll={keypad.onScroll}
      scrollEventThrottle={16}
      contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: keypad.paddingBottom }}
      keyboardShouldPersistTaps="handled"
    >
      <ScrollIntoViewContext.Provider value={keypad.scrollIntoView}>
        <Text style={font.small}>
          {readyMade ? "Tap a number to change it. Add your weights now, or as you train." : "Compare it with your page. Tap a number to change it."}
          {unclear > 0 ? ` ${unclear} ${unclear === 1 ? "line needs" : "lines need"} an exercise.` : ""}
        </Text>
        <DayPicker plan={draft} day={day} onDay={setDayId} mark={(d) => (unclearIn(d) > 0 ? ` · ${unclearIn(d)} to check` : "")} />
        <Text style={s.day}>{dayTitle(day, draft)}</Text>
        {day.exercises.length === 0 ? <Text style={font.small}>Nothing left on this day.</Text> : null}
        <Grid>
          {day.exercises.map((e) => (
            <Cell key={e.id} wide={6}>
              <View style={[s.block, layout !== "app" && { flexGrow: 1 }]}>
                <View style={s.head}>
                  {e.exerciseId ? <EquipmentBadge exerciseId={e.exerciseId} size={42} /> : <Icon name="help-circle-outline" size={30} color={colors.warmup} />}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={s.name}>{e.exerciseId ? exerciseById(e.exerciseId).name : "Which exercise is this?"}</Text>
                    {e.written ? <Text style={font.small}>On your page: {e.written}</Text> : null}
                  </View>
                  <IconButton name="trash-outline" label="Remove" color={colors.danger} onPress={() => edit(e.id, () => null)} />
                </View>
                <View style={s.tools}>
                  <Button
                    small
                    variant={e.exerciseId ? "secondary" : "primary"}
                    label={e.exerciseId ? "Change exercise" : "Choose exercise"}
                    onPress={() => {
                      closeKeypad();
                      router.push({ pathname: "/exercises", params: { for: "plan", line: e.id } });
                    }}
                  />
                  {e.exerciseId ? <InjuryBadge exerciseId={e.exerciseId} inRow /> : null}
                </View>
                {e.exerciseId ? (
                  <SetRows
                    tableId={e.id}
                    exerciseId={e.exerciseId}
                    rows={e.sets}
                    unit={unit}
                    onChange={(k, patch) => edit(e.id, (x) => ({ ...x, sets: x.sets.map((st, j) => (j === k ? { ...st, ...patch } : st)) }))}
                    onRemove={(k) => edit(e.id, (x) => ({ ...x, sets: x.sets.filter((_, j) => j !== k) }))}
                    onAdd={() => edit(e.id, (x) => ({ ...x, sets: [...x.sets, { type: "normal", weightKg: null, reps: null, seconds: null, ...x.sets.at(-1) }] }))}
                  />
                ) : null}
              </View>
            </Cell>
          ))}
        </Grid>
        <View style={{ gap: space.sm }}>
          <Button label="Use as today's goals" icon="play" variant="primary" disabled={ready === 0} onPress={() => save(() => start(day.id))} />
          <Button label={draft.days.length > 1 ? "Save the plan for later" : "Save for later"} disabled={!anyReady} onPress={() => save()} />
          <Button
            label="Don't use it"
            variant="ghost"
            onPress={() => askToDrop(draft)}
          />
        </View>
      </ScrollIntoViewContext.Provider>
    </ScrollView>
  );
}

/** The plan in use: today's day first, and any other can be started too. */
function Overview({ plan, onReplace }: { plan: Plan; onReplace: () => void }) {
  const start = useStartPlanDay();
  const workouts = useStore((s) => s.workouts);
  const activeId = useStore((s) => s.active?.id);
  const unit = useStore((s) => s.profile.unit);
  const today = todaysDay(plan, workouts);
  const [dayId, setDayId] = useState(today?.day.id ?? plan.days[0]!.id);
  const day = plan.days.find((d) => d.id === dayId) ?? plan.days[0]!;
  const isDone = (d: PlanDay) => workouts.some((w) => w.id === d.workoutId);
  /** "3 sets · 80 kg × 5", as checked. Sets that differ are listed one by one. */
  const goalsText = (e: PlanExercise) => {
    const each = e.sets.map((x) => (hasGoal(x) ? goalText(x, e.exerciseId!, unit) : ""));
    const goals = new Set(each).size === 1 ? each[0] : each.filter(Boolean).join(", ");
    return [`${e.sets.length} ${e.sets.length === 1 ? "set" : "sets"}`, goals].filter(Boolean).join(" · ");
  };

  return (
    <ScrollView contentContainerStyle={[s.upload, { maxWidth: 760 }]}>
      <DayPicker plan={plan} day={day} onDay={setDayId} mark={(d) => (isDone(d) ? " ✓" : "")} />
      <View style={{ gap: 2 }}>
        <Text style={s.day}>{dayTitle(day, plan)}</Text>
        {today?.day.id === day.id ? (
          <Text style={font.small}>{today.when === "done" ? "Done today" : today.when === "next" ? "Next in your plan" : "For today"}</Text>
        ) : isDone(day) ? (
          <Text style={font.small}>Done before</Text>
        ) : null}
      </View>
      <View style={{ gap: space.lg }}>
        {day.exercises.map((e) => (
          <View key={e.id} style={s.head}>
            <EquipmentBadge exerciseId={e.exerciseId!} size={42} />
            <View style={{ flex: 1 }}>
              <Text style={[font.body, { fontWeight: "700" }]}>{exerciseById(e.exerciseId!).name}</Text>
              <Text style={font.small}>{goalsText(e)}</Text>
            </View>
            <InjuryBadge exerciseId={e.exerciseId!} inRow />
          </View>
        ))}
      </View>
      <Button label={activeId && day.workoutId === activeId ? "Resume" : "Start with these goals"} icon="play" variant="primary" onPress={() => start(day.id)} />
      <View style={s.tools}>
        <Button small label="Change plan" icon="albums-outline" onPress={onReplace} />
        <Button
          small
          variant="ghost"
          label="Remove plan"
          onPress={() => confirm("Remove this plan?", "Workouts you did with it stay.", "Remove", () => useStore.getState().removePlan())}
        />
      </View>
    </ScrollView>
  );
}

const s = themedStyles(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  upload: { width: "100%", maxWidth: 560, padding: space.lg, gap: space.xl, paddingBottom: 80 },
  boards: { width: "100%", maxWidth: MAX_PAGE, padding: space.lg, gap: space.xxl, paddingBottom: 80 },
  drop: {
    alignItems: "center",
    gap: 6,
    padding: space.xl,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.textMuted,
    backgroundColor: colors.card,
  },
  photoButtons: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  link: { color: colors.accent, fontWeight: "700" },
  poster: { padding: space.lg, paddingTop: space.sm, gap: space.md },
  posterTitle: { color: scene.text, fontSize: 20, lineHeight: 26, fontWeight: "800" },
  posterText: { color: scene.muted, fontSize: 13, lineHeight: 18 },
  posterDay: { flexDirection: "row", alignItems: "center", gap: 5, minHeight: 22 },
  posterWeekday: { width: 32, color: scene.muted, fontSize: 12 },
  posterLabel: { flex: 1, color: scene.text, fontSize: 13, fontWeight: "600" },
  posterDot: { width: 8, height: 8, borderRadius: 4 },
  key: { flexDirection: "row", flexWrap: "wrap", gap: space.md },
  keyItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  reading: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md, padding: space.xl },
  problem: { flexDirection: "row", gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.dangerSoft },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  day: { color: colors.text, fontSize: 24, lineHeight: 32, fontWeight: "800" },
  block: { gap: space.md, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg },
  head: { flexDirection: "row", alignItems: "center", gap: space.md },
  name: { color: colors.text, fontSize: 18, fontWeight: "800" },
  tools: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
}));
