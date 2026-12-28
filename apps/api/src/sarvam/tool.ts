import { z } from "zod";
import { postToSarvam, SarvamError, type SarvamOptions } from "./client";
import { responseSchema } from "./llm";

/** gemma4 can see pictures. 105B can't, but knows Indian languages and gym words better. */
type Model = "gemma4" | "sarvam-105b";
type Content = string | ({ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } })[];

/**
 * Asks a chat model one question and gets the answer as fields, not as text.
 *
 * @param schema the fields. Their descriptions are part of the question
 * @returns the answer. It fits the schema, but its numbers can still be wrong
 * @throws {SarvamError} "not_understood" if the answer doesn't fit
 */
export async function askTool<T extends z.ZodType>(model: Model, schema: T, instructions: string, content: Content, maxTokens: number, options: SarvamOptions): Promise<z.infer<T>> {
  const { $schema: _, ...parameters } = z.toJSONSchema(schema, { io: "input" });
  const response = await postToSarvam(
    "/v2/chat/completions",
    {
      model,
      messages: [
        { role: "system", content: instructions },
        { role: "user", content },
      ],
      tools: [{ type: "function", function: { name: "answer", description: "The answer.", parameters } }],
      tool_choice: "required",
      // gemma4 doesn't think unless it's told to, and has no "none".
      ...(model === "sarvam-105b" ? { reasoning_effort: "none" } : {}),
      temperature: 0,
      max_tokens: maxTokens,
    },
    options,
  );
  const call = responseSchema.safeParse(await response.json().catch(() => null)).data?.choices[0]?.message.tool_calls?.[0];
  let answer: unknown = null;
  try {
    answer = JSON.parse(call?.function.arguments ?? "null");
  } catch {
    // Cut off or not JSON. Refused below.
  }
  const parsed = schema.safeParse(answer);
  if (!parsed.success) throw new SarvamError("not_understood");
  return parsed.data;
}
