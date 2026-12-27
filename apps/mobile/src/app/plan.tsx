/**
 * Goals or a roadmap from a photo or PDF. It has three steps on one page: choose
 * a file, check what Inko read, then see the plan and start any day.
 */
import { MAX_PLAN_MB, MAX_PLAN_PAGES } from "@inko/shared";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EquipmentBadge } from "../components/ExerciseDemo";
import { InjuryBadge } from "../components/InjuryBadge";
import { closeKeypad } from "../components/Keypad";
import { ScrollIntoViewContext, SetRows } from "../components/SetRows";
import { Text } from "../components/Text";
import { Button, Chip, Icon, IconButton, usePageStyle, type IconName } from "../components/ui";
import { useKeypadScroll } from "../components/useKeypadScroll";
import { Cell, Grid } from "../components/web/Grid";
import { showDialog } from "../components/Dialog";
import { exerciseById } from "../lib/exercises";
import { goalText, hasGoal } from "../lib/goals";
import { useLayout } from "../lib/layout";
import { hasCamera, pickPdf, pickPhotos, PLAN_WIDTH, takePhoto } from "../lib/pickFile";
import { dayTitle, planFrom, todaysDay, unclearIn, weeksOf, type Plan, type PlanDay, type PlanExercise } from "../lib/plan";
import { checkPlanFile, sizeText, tooBig } from "../lib/planFile";
import { confirm, notify } from "../lib/platform";
import { readClip } from "../lib/readClip";
import { useStartPlanDay } from "../lib/useStartWorkout";
import { sendPlan, voiceAvailable, type PlanReply } from "../lib/voiceApi";
import { useStore } from "../store";
import { colors, font, radius, space, themedStyles } from "../theme";

type Problem = Extract<PlanReply, { ok: false }>["code"];

const PROBLEMS: Record<Problem, string> = {
  bad_file: "Inko couldn't open that file. Use a clear photo, or a PDF without a password.",
  no_plan: "Inko found no exercises in it. Check that the names, sets and reps can be seen clearly.",
  too_long: `That file is too big. Use up to ${MAX_PLAN_PAGES} pages and ${MAX_PLAN_MB} MB.`,
  daily_limit: "You've used today's uploads. Try again tomorrow, or add your goals by hand.",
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
  const uploading = !draft && (!plan || replacing);

  return (
    <View style={[s.page, pageStyle, { paddingTop: insets.top + space.sm }]}>
      <View style={s.top}>
        <IconButton name="chevron-back" label="Back" onPress={() => (uploading && replacing ? setReplacing(false) : close())} size={24} color={colors.text} />
        <Text style={[font.heading, { flex: 1 }]} accessibilityRole="header" numberOfLines={1}>
          {draft ? "Check your plan" : uploading ? "Upload your goals" : plan!.title}
        </Text>
      </View>
      {draft ? <Check draft={draft} onSaved={() => setReplacing(false)} /> : uploading ? <Upload /> : <Overview plan={plan!} onReplace={() => setReplacing(true)} />}
    </View>
  );
}

interface Chosen {
  uri: string;
  type: "jpg" | "pdf";
  name: string;
  size?: number;
}

function Upload() {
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
      const pages = chosen.type === "pdf" ? ` · ${check.pages} ${check.pages === 1 ? "page" : "pages"}` : "";
      showDialog({
        title: chosen.type === "pdf" ? "Read this PDF?" : "Read this photo?",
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
  const pdf = async (): Promise<Chosen | null> => {
    const file = await pickPdf();
    return file ? { ...file, type: "pdf" } : null;
  };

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
    <ScrollView contentContainerStyle={s.upload}>
      <Text style={font.body}>Today's goals or a roadmap of many weeks, printed or handwritten, in English or an Indian language. You check everything before it's used.</Text>
      {problem ? (
        <View style={s.problem} accessibilityLiveRegion="polite">
          <Icon name="alert-circle-outline" size={20} color={colors.danger} />
          <Text style={[font.body, { flex: 1 }]}>{problem}</Text>
        </View>
      ) : null}
      {voiceAvailable ? (
        <View style={{ gap: space.md }}>
          {hasCamera ? <Choice icon="camera-outline" label="Take a photo" onPress={() => void choose(camera)} primary /> : null}
          <Choice icon="image-outline" label="Choose a photo" onPress={() => void choose(photo)} primary={!hasCamera} />
          <Choice icon="document-text-outline" label="Choose a PDF" onPress={() => void choose(pdf)} />
        </View>
      ) : (
        <Text style={font.small}>Reading files needs Inko's server, which isn't set up in this version.</Text>
      )}
      <Text style={font.small}>
        PDFs can have up to {MAX_PLAN_PAGES} pages and {MAX_PLAN_MB} MB. The file is sent to Sarvam AI to be read, and Sarvam keeps it for up to 8 days. Inko doesn't keep the file, so leave out pages with
        personal or medical details.
      </Text>
    </ScrollView>
  );
}

const Choice = ({ icon, label, onPress, primary }: { icon: IconName; label: string; onPress: () => void; primary?: boolean }) => (
  <Button icon={icon} label={label} onPress={onPress} variant={primary ? "primary" : "secondary"} />
);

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
          Compare it with your page. Tap a number to change it.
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
            onPress={() => confirm("Throw this away?", "You'd have to upload the file again.", "Throw away", () => useStore.getState().setPlanDraft(null), { cancelLabel: "Keep checking" })}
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
        <Button small label="Upload a new one" icon="cloud-upload-outline" onPress={onReplace} />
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
  reading: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md, padding: space.xl },
  problem: { flexDirection: "row", gap: space.md, padding: space.lg, borderRadius: radius.md, backgroundColor: colors.dangerSoft },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  day: { color: colors.text, fontSize: 24, lineHeight: 32, fontWeight: "800" },
  block: { gap: space.md, backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg },
  head: { flexDirection: "row", alignItems: "center", gap: space.md },
  name: { color: colors.text, fontSize: 18, fontWeight: "800" },
  tools: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
}));
