import { limited } from "@/lib/server/guard";
import { validSessionId } from "@/lib/server/sessions";
import { readAgentKey } from "@/lib/server/agentKeys";
import type { StreamEvent } from "@/lib/agent/provider";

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

type Turn = { role: "user" | "assistant"; text: string };

type SelectionNode = { id: string; type: string; name: string; path?: string; text?: string };

function systemPrompt(context: { projectName?: string; page?: string; selection?: string[]; selectionNodes?: SelectionNode[] } | undefined): string {
  const picked = context?.selectionNodes ?? [];
  const list = picked.length
    ? ` The selection is: ${picked
        .slice(0, 8)
        .map((n, i) => `${i + 1}) ${n.type} "${n.name}"${n.path ? ` in ${n.path}` : ""}${n.text ? `, text: "${n.text}"` : ""} (id ${n.id})`)
        .join("; ")}.`
    : "";
  const where = context
    ? `The person is editing "${context.projectName ?? "a project"}", page "${context.page ?? "Home"}", with ${context.selection?.length ?? 0} block(s) selected.${list}`
    : "";
  return [
    "You are the agent inside SDEX Studio, an editor for building interfaces.",
    "Answer in the person's language and keep it short. When they ask for a change, say what you would change and where, in one or two sentences, before anything else.",
    "You cannot edit the document yourself yet: you have no tools wired in this build, so never claim you changed something.",
    "When the person asks about the selection, name the blocks you were told about above instead of saying you cannot see them.",
    where,
  ]
    .filter(Boolean)
    .join(" ");
}

export async function POST(req: Request) {
  if (limited("agent-chat", req, 40, 60_000)) {
    return Response.json({ error: "too many turns, wait a minute" }, { status: 429 });
  }

  const body = (await req.json().catch(() => null)) as { session?: unknown; messages?: unknown; context?: unknown } | null;
  const session = body?.session;
  if (!validSessionId(session)) return Response.json({ error: "session id missing or malformed" }, { status: 400 });

  const messages = Array.isArray(body?.messages)
    ? (body.messages as Turn[]).filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string" && m.text.trim())
    : [];
  if (!messages.length) return Response.json({ error: "there is nothing to send" }, { status: 400 });
  if (messages.reduce((n, m) => n + m.text.length, 0) > MAX_CHARS) {
    return Response.json({ error: "this conversation is longer than the chat can send at once" }, { status: 413 });
  }

  const saved = await readAgentKey(session);
  if (!saved) return Response.json({ error: "No model is connected yet. Your message stays here until one is." }, { status: 409 });

  const context = (body?.context ?? undefined) as { projectName?: string; page?: string; selection?: string[] } | undefined;
  const recent = messages.slice(-MAX_TURNS);
  const system = systemPrompt(context);

  /**
   * Each provider is asked in its own wire format and both are read back as the same frames, so the
   * pane cannot tell them apart. Gemini streams `candidates[0].content.parts`; Agnes streams
   * OpenAI-shaped `choices[0].delta`.
   */
  const request: { url: string; init: RequestInit } =
    saved.provider === "agnes"
      ? {
          url: `${AGNES}/chat/completions`,
          init: {
            method: "POST",
            headers: { "content-type": "application/json", authorization: `Bearer ${saved.key}` },
            body: JSON.stringify({
              model: saved.model,
              messages: [{ role: "system", content: system }, ...recent.map((m) => ({ role: m.role, content: m.text }))],
              stream: true,
              temperature: 0.6,
              max_tokens: 1024,
            }),
            cache: "no-store",
          },
        }
      : {
          url: `${GEMINI}/models/${encodeURIComponent(saved.model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(saved.key)}`,
          init: {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents: recent.map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.text }] })),
              generationConfig: { temperature: 0.6, maxOutputTokens: 1024 },
            }),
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
              choices?: { delta?: { content?: string | null } }[];
              error?: { message?: string };
            };
            try {
              chunk = JSON.parse(raw);
            } catch {
              continue;
            }
            if (chunk.error?.message) {
              send({ type: "error", message: chunk.error.message });
              continue;
            }
            // Agnes, OpenAI-shaped: one delta per frame.
            const delta = chunk.choices?.[0]?.delta?.content;
            if (typeof delta === "string" && delta) send({ type: "text", delta });
            for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
              if (typeof part.text === "string" && part.text) send({ type: "text", delta: part.text });
              // No tools are declared in this build, so a call cannot arrive yet. The mapping is here
              // so that the day one is declared it lands as the same card the chat already draws.
              else if (part.functionCall?.name) send({ type: "tool-start", call: { id: `${part.functionCall.name}-${Date.now()}`, name: part.functionCall.name, input: part.functionCall.args } });
            }
          }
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
