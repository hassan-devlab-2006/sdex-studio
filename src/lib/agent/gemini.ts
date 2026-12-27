/**
 * The Gemini wire adapter.
 *
 * Gemini asks in its own shape: a `Schema` that is the OpenAPI subset rather than JSON Schema, tool
 * declarations under `functionDeclarations`, a call as a `functionCall` part on the model turn, and
 * its answer as a `functionResponse` part on a user turn. Everything here is pure and takes plain
 * values, so the mapping is tested without a network or a key: the shape being wrong is what makes a
 * whole provider answer "the request is invalid" on every turn.
 */

export type GeminiWireCall = { id: string; name: string; arguments: string };
export type GeminiTurn =
  | { role: "user" | "assistant"; text: string; toolCalls?: GeminiWireCall[] }
  | { role: "tool"; text: string; toolCallId: string };
export type GeminiToolDef = { name: string; description: string; parameters: unknown };

/**
 * Gemini's `Schema` is the OpenAPI subset, not JSON Schema: it has no `additionalProperties`, no
 * `$schema`, and it rejects an empty `required` list. Sending the tools' own schema straight through
 * is what makes the whole request come back 400, which reads in the pane as the provider refusing
 * every turn. This walks the schema and keeps only what the other side knows.
 */
export function geminiSchema(raw: unknown, depth = 0): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || depth > 8) return null;
  const src = raw as Record<string, unknown>;
  const type = typeof src.type === "string" ? src.type.toLowerCase() : undefined;
  const out: Record<string, unknown> = {};
  if (typeof src.description === "string") out.description = src.description;
  if (Array.isArray(src.enum)) out.enum = src.enum.map((v) => String(v));
  if (type === "object" || (src.properties && typeof src.properties === "object")) {
    const given = (src.properties && typeof src.properties === "object" ? src.properties : {}) as Record<string, unknown>;
    const properties: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(given)) {
      const mapped = geminiSchema(value, depth + 1);
      if (mapped) properties[key] = mapped;
    }
    out.type = "object";
    out.properties = properties;
    const required = Array.isArray(src.required)
      ? (src.required as unknown[]).filter((k): k is string => typeof k === "string" && k in properties)
      : [];
    if (required.length) out.required = required;
    return out;
  }
  if (type === "array" || src.items) {
    out.type = "array";
    const items = geminiSchema(src.items, depth + 1);
    out.items = items ?? { type: "string" };
    return out;
  }
  if (type) out.type = type;
  return out;
}

/** The tool list in the shape Gemini declares it, or nothing at all when there is nothing to call. */
export function geminiTools(tools: GeminiToolDef[]) {
  if (!tools.length) return undefined;
  return [
    {
      functionDeclarations: tools.map((t) => ({
        name: t.name,
        description: t.description,
        parameters: geminiSchema(t.parameters) ?? { type: "object", properties: {} },
      })),
    },
  ];
}

/**
 * The conversation in Gemini's shape: `user` and `model` turns, a call as a `functionCall` part on the
 * model turn that made it, and its answer as a `functionResponse` part on a user turn. A tool answer
 * is sent back to the model as a user turn because Gemini's `Content.role` is only ever user or model,
 * and neighbouring turns of the same role are merged: a strict alternation is what the API validates.
 */
export function geminiContents(turns: GeminiTurn[]): { role: "user" | "model"; parts: Record<string, unknown>[] }[] {
  const names = new Map<string, string>();
  for (const turn of turns) {
    if (turn.role !== "tool" && turn.toolCalls) for (const call of turn.toolCalls) names.set(call.id, call.name);
  }
  const contents: { role: "user" | "model"; parts: Record<string, unknown>[] }[] = [];
  const push = (role: "user" | "model", parts: Record<string, unknown>[]) => {
    if (!parts.length) return;
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push(...parts);
    else contents.push({ role, parts });
  };
  for (const turn of turns) {
    if (turn.role === "tool") {
      // The id was made by this route or by the run; its name is on the call that asked for it. An id
      // that names nothing is still answered, under the id itself, rather than dropped mid-turn.
      const name = names.get(turn.toolCallId) ?? turn.toolCallId.replace(/-\d+$/, "") ?? "tool";
      let response: unknown;
      try {
        const parsed = JSON.parse(turn.text) as unknown;
        response = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { result: parsed };
      } catch {
        response = { result: turn.text };
      }
      push("user", [{ functionResponse: { name, response } }]);
      continue;
    }
    if (turn.role === "user") {
      push("user", turn.text.trim() ? [{ text: turn.text }] : []);
      continue;
    }
    const parts: Record<string, unknown>[] = [];
    if (turn.text.trim()) parts.push({ text: turn.text });
    for (const call of turn.toolCalls ?? []) {
      let args: unknown = {};
      try {
        args = call.arguments ? JSON.parse(call.arguments) : {};
      } catch {
        args = {};
      }
      parts.push({ functionCall: { name: call.name, args: args && typeof args === "object" ? args : {} } });
    }
    push("model", parts);
  }
  return contents;
}
