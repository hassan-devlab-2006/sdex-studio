import { limited } from "@/lib/server/guard";
import { validSessionId } from "@/lib/server/sessions";
import { readAgentKey } from "@/lib/server/agentKeys";
import type { StreamEvent } from "@/lib/agent/provider";
import type { GeminiToolDef, GeminiTurn, GeminiWireCall } from "@/lib/agent/gemini";
import { trimToolHistory } from "@/lib/agent/history";
import { providerBody } from "@/lib/agent/wire";
import { systemPrompt, WRITE_NAMES } from "@/lib/agent/system";

/**
 * One turn of the in-product chat, streamed from the provider.
 *
 * POST /api/v1/agent/chat  { session, messages, context }  ->  text/event-stream of StreamEvent
 *
 * The key stays here. The browser sends a conversation and receives deltas; it never sees the key,
 * and it cannot ask this route for one. When no key is stored the route says so plainly instead of
 * pretending a model is behind it, and when the provider refuses, its own words are what come back.
 */

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GEMINI = "https://generativelanguage.googleapis.com/v1beta";
const AGNES = process.env.AGNES_BASE ?? "https://apihub.agnes-ai.com/v1";
const MAX_TURNS = 24;
const MAX_CHARS = 8000;

type WireCall = GeminiWireCall;
type Turn = GeminiTurn;
type ToolDef = GeminiToolDef;


export async function POST(req: Request) {
  if (limited("agent-chat", req, 40, 60_000)) {
    return Response.json({ error: "too many turns, wait a minute" }, { status: 429 });
  }

  const body = (await req.json().catch(() => null)) as { session?: unknown; messages?: unknown; context?: unknown; tools?: unknown } | null;
  const session = body?.session;
  if (!validSessionId(session)) return Response.json({ error: "session id missing or malformed" }, { status: 400 });

  const messages = Array.isArray(body?.messages)
    ? (body.messages as Turn[]).filter(
        (m) =>
          m &&
          (m.role === "user" || m.role === "assistant" || m.role === "tool") &&
          typeof m.text === "string" &&
          (m.text.trim() || m.role === "assistant" || m.role === "tool"),
      )
    : [];
  const tools = Array.isArray(body?.tools) ? (body.tools as { name: string; description: string; parameters: unknown }[]) : [];
  if (!messages.length) return Response.json({ error: "there is nothing to send" }, { status: 400 });
  // Tool answers are machine payloads, not conversation: they are bounded on their own, so a long
  // outline coming back from a read does not read as a conversation that is too long to send.
  if (messages.filter((m) => m.role !== "tool").reduce((n, m) => n + m.text.length, 0) > MAX_CHARS) {
    return Response.json({ error: "this conversation is longer than the chat can send at once" }, { status: 413 });
  }

  const saved = await readAgentKey(session);
  if (!saved) return Response.json({ error: "No model is connected yet. Your message stays here until one is." }, { status: 409 });

  const context = (body?.context ?? undefined) as
    | { projectName?: string; page?: string; selection?: string[]; tree?: string; screenshot?: string; run?: { projectId?: string; projectName?: string; pages?: string[]; sections?: string[] } }
    | undefined;
  // A data URL of a JPEG, or nothing. Anything else is dropped rather than forwarded to a provider
  // that would reject the whole turn over it.
  const shot = typeof context?.screenshot === "string" && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(context.screenshot) ? context.screenshot : "";
  // A run re-sends this whole list on every step. The oldest tool answers are the biggest and the
  // least useful by then, so they are stubbed down to a note: the shape of the conversation stays,
  // the payload that no longer earns its tokens goes.
  const recent = trimToolHistory(messages.slice(-MAX_TURNS));
  const system = systemPrompt(context, tools.length > 0, tools.some((t) => WRITE_NAMES.has(t.name)));


  /**
   * Each provider is asked in its own wire format and both are read back as the same frames, so the
   * pane cannot tell them apart. Gemini streams `candidates[0].content.parts`; Agnes streams
   * OpenAI-shaped `choices[0].delta`.
   */
  // Agnes and any OpenAI-compatible endpoint speak the same wire format; only the address and the
  // model name differ, so one branch serves both and a local model is not a second code path.
  const openaiBase = saved.provider === "custom" ? (saved.baseUrl ?? "") : AGNES;
  if (saved.provider === "custom" && !openaiBase) {
    return Response.json({ error: "The saved endpoint has no base URL. Connect it again from the chat." }, { status: 409 });
  }
  const request: { url: string; init: RequestInit } =
    saved.provider !== "gemini"
      ? {
          url: `${openaiBase}/chat/completions`,
          init: {
            method: "POST",
            headers: { "content-type": "application/json", authorization: `Bearer ${saved.key}` },
            body: JSON.stringify(
              providerBody({
                provider: saved.provider === "custom" ? "custom" : "agnes",
                model: saved.model,
                system,
                turns: recent,
                tools,
                shot,
                // A local model writes a tool call in full or the turn is cut in half. Agnes has only
                // been proven at 1024, so that stays the default until a real turn says otherwise;
                // AGNES_MAX_TOKENS raises it without a code change.
                maxTokens: saved.provider === "custom" ? 8192 : Number(process.env.AGNES_MAX_TOKENS ?? 1024),
              }),
            ),
            cache: "no-store",
          },
        }
      : {
          // The key rides in a header, not in the URL: a query string ends up in logs, traces and
          // anything that records the address of a request.
          url: `${GEMINI}/models/${encodeURIComponent(saved.model)}:streamGenerateContent?alt=sse`,
          init: {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": saved.key },
            body: JSON.stringify(providerBody({ provider: "gemini", model: saved.model, system, turns: recent, tools, shot })),
            cache: "no-store",
          },
        };

  /**
   * The free tier answers 429 when too many requests land in a minute. One retry, after a short wait,
   * is the difference between a person seeing a rate-limit sentence for a turn that would have
   * worked and a turn that simply goes through. Exactly one: no loop, no hammering.
   */
  const once = () => fetch(request.url, request.init).catch(() => null);
  let upstream = await once();
  if (upstream && upstream.status === 429) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    upstream = await once();
  }

  if (!upstream || !upstream.ok || !upstream.body) {
    const detail = upstream ? ((await upstream.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message : null;
    const message = detail ?? (upstream ? `the provider refused this turn (${upstream.status})` : "the provider could not be reached");
    if (upstream && upstream.status === 429) {
      return Response.json({ error: `${message} This turn was tried twice and both were rate limited; nothing else was sent.` }, { status: 429 });
    }
    return Response.json({ error: message }, { status: upstream && upstream.status >= 400 ? upstream.status : 502 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: StreamEvent) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      const reader = upstream.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      // Keyed by the provider's own index: an array indexed by it can end up sparse when a provider
      // starts at 1 or skips a slot, and a hole in it is a crash waiting for whoever iterates it.
      const calls = new Map<number, { id: string; name: string; args: string }>();
      // A frame that will not parse is skipped, but not forgotten: if nothing else arrived, that is
      // what the turn has to report instead of looking like an empty answer.
      let skipped = 0;
      let firstSkipped = "";
      let delivered = 0;
      // Gemini has no call id of its own, so one is made per part and this keeps two apart.
      let geminiCalls = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";
          for (const frame of frames) {
            const line = frame.split("\n").find((l) => l.startsWith("data:"));
            if (!line) continue;
            const raw = line.slice(5).trim();
            if (!raw || raw === "[DONE]") continue;
            let chunk: {
              candidates?: { content?: { parts?: { text?: string; functionCall?: { name?: string; args?: unknown } }[] } }[];
              choices?: { delta?: { content?: string | null; tool_calls?: unknown[] }; finish_reason?: string | null }[];
              error?: { message?: string };
            };
            try {
              chunk = JSON.parse(raw);
            } catch {
              skipped += 1;
              if (!firstSkipped) firstSkipped = raw.slice(0, 160);
              continue;
            }
            if (chunk.error?.message) {
              send({ type: "error", message: chunk.error.message });
              continue;
            }
            // Agnes, OpenAI-shaped: one delta per frame, and tool calls arrive in pieces.
            const delta = chunk.choices?.[0]?.delta?.content;
            if (typeof delta === "string" && delta) {
              delivered += 1;
              send({ type: "text", delta });
            }
            for (const piece of (chunk.choices?.[0]?.delta as { tool_calls?: { index?: number; id?: string; function?: { name?: string; arguments?: string } }[] } | undefined)?.tool_calls ?? []) {
              const at = piece.index ?? calls.size;
              const current = calls.get(at) ?? { id: piece.id ?? `call_${at}`, name: "", args: "" };
              if (piece.id) current.id = piece.id;
              if (piece.function?.name) current.name += piece.function.name;
              if (piece.function?.arguments) current.args += piece.function.arguments;
              calls.set(at, current);
            }
            for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
              if (typeof part.text === "string" && part.text) send({ type: "text", delta: part.text });
              // Gemini sends the whole call in one part, with its arguments already parsed. The id is
              // made here because Gemini has none, and the counter keeps two calls in one frame apart.
              else if (part.functionCall?.name) {
                delivered += 1;
                send({
                  type: "tool-start",
                  call: { id: `${part.functionCall.name}-${Date.now()}-${++geminiCalls}`, name: part.functionCall.name, input: part.functionCall.args },
                });
              }
            }
          }
        }
        for (const call of calls.values()) {
          if (!call.name) continue;
          let input: unknown = {};
          try {
            input = call.args ? JSON.parse(call.args) : {};
          } catch {
            input = { _raw: call.args };
          }
          delivered += 1;
          send({ type: "tool-start", call: { id: call.id, name: call.name, input } });
        }
        // Nothing arrived and frames were dropped: say so, with the first one, rather than closing a
        // turn that looks like the model chose to stay silent.
        if (!delivered && skipped) {
          send({ type: "error", message: `the provider's answer could not be read (${skipped} frame${skipped === 1 ? "" : "s"}): ${firstSkipped}` });
        }
        send({ type: "done" });
      } catch (error) {
        send({ type: "error", message: error instanceof Error ? error.message : "the turn did not finish" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-store, no-transform", connection: "keep-alive" },
  });
}
