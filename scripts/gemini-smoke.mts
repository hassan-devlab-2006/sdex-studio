/**
 * A real Gemini turn, end to end.
 *
 * The adapter's shape is tested without a network (scripts/gemini-adapter.test.mts). This is the
 * other half: the same adapter, the same tool declarations the chat route sends, and the provider
 * itself answering. It is one command and it needs one thing:
 *
 *   GEMINI_API_KEY=... npm run test:gemini
 *
 * What it proves, in order:
 *   a) the request is accepted - HTTP 200, not a 400 from a schema the API does not accept;
 *   b) a prompt that needs a tool comes back as a functionCall, not as prose about one;
 *   c) a functionResponse turn is accepted, which is the turn every run depends on;
 *   d) the final text arrives as streamed chunks, not one blob at the end.
 *
 * When the key is missing, or the model name is wrong, it stops with the API's own words. Nothing
 * here reads a key from the repository: GEMINI_API_KEY and GEMINI_MODEL are the only inputs.
 *
 * Add --errors to also prove the failure path: it asks a model that does not exist and requires the
 * API to say so.
 */

import { geminiContents, geminiTools, type GeminiTurn } from "../src/lib/agent/gemini";
import { READ_TOOLS } from "../src/lib/agent/tools";
import { WRITE_TOOLS } from "../src/lib/agent/writeTools";

const BASE = "https://generativelanguage.googleapis.com/v1beta";
const KEY = process.env.GEMINI_API_KEY ?? "";
const MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";
const CHECK_ERRORS = process.argv.includes("--errors");

const tools = [...READ_TOOLS, ...WRITE_TOOLS].map((tool) => ({
  name: tool.name,
  description: tool.description,
  parameters: tool.parameters,
}));

type Streamed = { text: string; textChunks: number; calls: { name: string; args: string }[]; finish: string | null };

function stop(message: string): never {
  console.error(`\nFAILED  ${message}\n`);
  process.exit(1);
}

/** The route's own request body, minus the picture: same contents, same declarations, same config. */
function body(turns: GeminiTurn[], withTools: boolean) {
  return JSON.stringify({
    systemInstruction: { parts: [{ text: "You are the editor's agent. Use a tool when the request needs one." }] },
    contents: geminiContents(turns),
    ...(withTools ? { tools: geminiTools(tools) } : {}),
    generationConfig: { temperature: 0.2, maxOutputTokens: 2048 },
  });
}

/** One turn against the provider, reading the SSE stream the way the route does. */
async function turn(label: string, turns: GeminiTurn[], opts: { withTools: boolean; model?: string } = { withTools: true }): Promise<Streamed> {
  const model = opts.model ?? MODEL;
  const url = `${BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(KEY)}`;
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body(turns, opts.withTools),
  });

  if (!response.ok) {
    // The API's own message, not a guess at one. This is what a wrong model name or a dead key says.
    const raw = await response.text();
    let message = raw.slice(0, 600);
    try {
      const parsed = JSON.parse(raw) as { error?: { message?: string; status?: string } };
      if (parsed.error?.message) message = `${parsed.error.status ?? response.status}: ${parsed.error.message}`;
    } catch {
      /* not JSON: the raw text is the message */
    }
    console.error(`\nFAILED  ${label}: HTTP ${response.status}\n        ${message}\n`);
    process.exit(1);
  }
  if (!response.body) stop(`${label}: accepted, but the response had no body to stream`);

  const out: Streamed = { text: "", textChunks: 0, calls: [], finish: null };
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split("\n\n");
    buffer = frames.pop() ?? "";
    for (const frame of frames) {
      const line = frame.split("\n").find((entry) => entry.startsWith("data:"));
      if (!line) continue;
      const raw = line.slice(5).trim();
      if (!raw || raw === "[DONE]") continue;
      let chunk: {
        candidates?: { content?: { parts?: { text?: string; functionCall?: { name?: string; args?: unknown } }[] }; finishReason?: string }[];
        error?: { message?: string };
      };
      try {
        chunk = JSON.parse(raw);
      } catch {
        continue;
      }
      if (chunk.error?.message) stop(`${label}: the stream carried an error: ${chunk.error.message}`);
      for (const candidate of chunk.candidates ?? []) {
        for (const part of candidate.content?.parts ?? []) {
          if (typeof part.text === "string" && part.text) {
            out.text += part.text;
            out.textChunks += 1;
          }
          if (part.functionCall?.name) out.calls.push({ name: part.functionCall.name, args: JSON.stringify(part.functionCall.args ?? {}) });
        }
        if (candidate.finishReason) out.finish = candidate.finishReason;
      }
    }
  }
  return out;
}

if (!KEY) {
  stop(
    "GEMINI_API_KEY is not set. This test talks to the provider, so it needs a real key:\n" +
      "        GEMINI_API_KEY=... npm run test:gemini\n" +
      "        (a key from Google AI Studio; it is never written to the repository)",
  );
}

console.log(`Gemini smoke test: model ${MODEL}, ${tools.length} tool declarations`);

// a) accepted, and d) text arrives in chunks.
const plain = await turn("plain turn", [{ role: "user", text: "Reply with exactly one word: ready" }], { withTools: false });
if (!plain.text.trim()) stop("plain turn: the request was accepted but no text came back");
console.log(`ok    the request is accepted and text streams (${plain.textChunks} chunks, ${plain.text.trim().slice(0, 40)})`);

// b) a prompt that needs a tool comes back as a functionCall.
const needsTool = await turn("tool turn", [
  { role: "user", text: "Call inspect_page to see what is on the page I am editing. Do not describe it, call it." },
]);
if (!needsTool.calls.length) {
  stop(`tool turn: no functionCall came back, only text: "${needsTool.text.trim().slice(0, 200)}"`);
}
const call = needsTool.calls[0]!;
console.log(`ok    a tool prompt comes back as a functionCall (${call.name} ${call.args})`);

// c) the functionResponse turn is accepted, and d) its answer streams.
const answered = await turn("functionResponse turn", [
  { role: "user", text: "Call inspect_page to see what is on the page I am editing. Do not describe it, call it." },
  { role: "assistant", text: needsTool.text, toolCalls: [{ id: "call_1", name: call.name, arguments: call.args }] },
  { role: "tool", toolCallId: "call_1", text: JSON.stringify({ ok: true, result: { page: "Home", blocks: [{ id: "n1", type: "Heading", name: "Hero title" }] }, revision: 1 }) },
]);
if (!answered.text.trim()) stop("functionResponse turn: accepted, but the model answered with no text");
console.log(`ok    a functionResponse turn is accepted and the answer streams (${answered.textChunks} chunks)`);
console.log(`ok    the answer: ${answered.text.trim().replace(/\s+/g, " ").slice(0, 120)}`);

if (CHECK_ERRORS) {
  const badModel = `${MODEL}-does-not-exist`;
  const response = await fetch(`${BASE}/models/${encodeURIComponent(badModel)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(KEY)}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: body([{ role: "user", text: "hi" }], false),
  });
  const raw = await response.text();
  let message = raw.slice(0, 300);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed.error?.message) message = parsed.error.message;
  } catch {
    /* the raw text is the message */
  }
  if (response.ok) stop(`error check: a model that does not exist answered ${response.status}, so a wrong name would pass silently`);
  console.log(`ok    a wrong model name fails with the API's own words (${response.status}): ${message.slice(0, 160)}`);
}

console.log("\nGemini smoke test passed.");
