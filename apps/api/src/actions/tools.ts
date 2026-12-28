import { EXERCISES } from "@inko/shared";
import { z } from "zod";

/**
 * The actions 105B may choose from, and the details each one carries.
 *
 * One definition does two jobs: it is turned into the tool list we send to the
 * model, and it checks what comes back. That way the two can't drift apart.
 *
 * These are the model's raw answers. check.ts decides whether to trust them.
 */

/**
 * The exercises 105B can choose from. Cardio is left out: voice can't save time yet, and
 * in our tests two more names made "Squat 100 kilo 5 reps 3 sets" go wrong in 2 of 6 runs.
 */
export const VOICE_EXERCISES = EXERCISES.filter((e) => e.muscleGroup !== "cardio");

const exerciseId = z.enum(["unclear", ...VOICE_EXERCISES.map((e) => e.id)]);
const unit = z.enum(["kg", "lb"]).nullable();

const schemas = {
  log_sets: z.object({
    exercise_id: exerciseId,
    mode: z.enum(["add", "day_total"]),
    groups: z
      .array(
        z.object({
          sets: z.number().int().describe("1 unless the speaker said a set count"),
          reps: z.number().int().nullable(),
          weight: z.number().nullable(),
          unit,
        }),
      )
      .min(1)
      .max(20),
  }),
  fix_last: z.object({
    which: z.enum(["all", "last_set"]),
    exercise_id: exerciseId.nullable(),
    sets: z.number().int().nullable(),
    reps: z.number().int().nullable(),
    weight: z.number().nullable(),
    unit,
  }),
  undo_last: z.object({}),
  set_goal: z.object({
    kind: z.enum(["day_sets", "week_days"]),
    exercise_id: exerciseId.nullable(),
    target: z.number().int(),
  }),
  get_summary: z.object({ period: z.enum(["today", "week"]) }),
  ask_user: z.object({ reason: z.enum(["off_topic", "unclear"]) }),
};

const descriptions: Record<ToolName, string> = {
  log_sets: "Save sets the speaker did.",
  fix_last: "Correct the last entry, or fill in a detail Inko just asked for. Use null for anything that stays the same.",
  undo_last: "Remove the last entry completely.",
  set_goal: "Set a target: day_sets is sets of one exercise today, week_days is gym days per week.",
  get_summary: "The speaker wants to hear a summary.",
  ask_user: "The sentence is not about training, or you cannot tell what to do.",
};

type ToolName = keyof typeof schemas;
type Args<N extends ToolName> = z.infer<(typeof schemas)[N]>;

/** One raw answer from the model, for example { type: "undo_last" }. */
export type RawAction = { [N in ToolName]: { type: N } & Args<N> }[ToolName];

/** The tool list in the format Sarvam's chat API expects. */
export const TOOLS = Object.entries(schemas).map(([name, schema]) => {
  const { $schema, ...parameters } = z.toJSONSchema(schema);
  return {
    type: "function",
    function: { name, description: descriptions[name as ToolName], parameters },
  };
});

/**
 * Reads one tool call from the model.
 *
 * @param name the tool it chose
 * @param args its details, which Sarvam sends as JSON text
 * @returns the action, or a sentence saying why it can't be used
 */
export function readToolCall(name: string, args: string): RawAction | string {
  if (!Object.hasOwn(schemas, name)) return `unknown tool ${name}`;
  let json: unknown;
  try {
    json = JSON.parse(args || "{}");
  } catch {
    return `${name}: arguments are not valid JSON`;
  }
  const parsed = schemas[name as ToolName].safeParse(json);
  if (!parsed.success) return `${name}: ${z.prettifyError(parsed.error)}`;
  return { type: name, ...parsed.data } as RawAction;
}
