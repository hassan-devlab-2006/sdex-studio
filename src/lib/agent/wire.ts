/**
 * The body a provider is asked with, in one place.
 *
 * Two things send a turn: the app's own route, when the editor is open in a browser, and the desktop
 * shell's main process, when it is the desktop app. Both must ask the provider the same question, so
 * the shape is built here and the only thing each side adds is the address and the key.
 *
 * The key is deliberately not a parameter: whoever holds it wraps this body.
 */

import { geminiContents, geminiTools, type GeminiToolDef, type GeminiTurn } from "./gemini";

export type WireProvider = "gemini" | "agnes" | "custom";

/**
 * Their docs retire agnes-2.5-flash on 30 November 2026 and name agnes-3.0-flash as the successor, so
 * a key saved against the old name moves to the new one instead of building on a retired model.
 */
export function wireModel(provider: WireProvider, model: string): string {
  return provider === "agnes" && model === "agnes-2.5-flash" ? "agnes-3.0-flash" : model;
}

export type WireInput = {
  provider: WireProvider;
  model: string;
  system: string;
  turns: GeminiTurn[];
  tools: GeminiToolDef[];
  /** A data URL of a JPEG or PNG, or empty. It rides on the newest user turn. */
  shot?: string;
  /**
   * The ceiling on the answer, for the OpenAI-shaped providers. It is the caller's because it is the
   * one number a provider may refuse: Agnes has only ever been proven at 1024, and a value it rejects
   * fails the whole turn rather than shortening it.
   */
  maxTokens?: number;
};

/** Gemini's picture: an inline part on the last user turn. */
export function withShot(
  contents: { role: "user" | "model"; parts: Record<string, unknown>[] }[],
  shot: string,
): { role: "user" | "model"; parts: Record<string, unknown>[] }[] {
  if (!shot) return contents;
  const last = contents[contents.length - 1];
  const media = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(shot);
  if (!last || last.role !== "user" || !media) return contents;
  return [...contents.slice(0, -1), { ...last, parts: [...last.parts, { inlineData: { mimeType: media[1], data: media[2] } }] }];
}

export function providerBody(input: WireInput): Record<string, unknown> {
  const { provider, system, turns, tools } = input;
  const model = wireModel(provider, input.model);
  if (provider === "gemini") {
    const declarations = geminiTools(tools);
    return {
      systemInstruction: { parts: [{ text: system }] },
      contents: withShot(geminiContents(turns), input.shot ?? ""),
      ...(declarations ? { tools: declarations } : {}),
      generationConfig: { temperature: 0.2, maxOutputTokens: 8192 },
    };
  }
  return {
    model,
    messages: [
      { role: "system", content: system },
      ...turns.map((turn, index) =>
        turn.role === "tool"
          ? { role: "tool", tool_call_id: turn.toolCallId, content: turn.text }
          : {
              role: turn.role,
              // The picture rides on the newest user turn, where the question is: an image on an older
              // turn would be re-sent with every step of the run.
              content:
                input.shot && turn.role === "user" && index === turns.length - 1
                  ? [
                      { type: "text", text: turn.text || "Look at the page as it stands." },
                      { type: "image_url", image_url: { url: input.shot } },
                    ]
                  : turn.text || null,
              ...(turn.role === "assistant" && turn.toolCalls?.length
                ? { tool_calls: turn.toolCalls.map((call) => ({ id: call.id, type: "function", function: { name: call.name, arguments: call.arguments } })) }
                : {}),
            },
      ),
    ],
    ...(tools.length
      ? { tools: tools.map((tool) => ({ type: "function", function: { name: tool.name, description: tool.description, parameters: tool.parameters } })), tool_choice: "auto" }
      : {}),
    stream: true,
    temperature: 0.2,
    // A local model writes a tool call in full or the turn is cut in half, so the ceiling is the
    // model's own, not a pane-sized budget. 1024 is where Agnes has been proven; anything higher has
    // to be confirmed against the provider before it becomes the default.
    max_tokens: input.maxTokens ?? (provider === "custom" ? 8192 : 1024),
  };
}
