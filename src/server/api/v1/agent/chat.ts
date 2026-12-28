import { limited } from "@/lib/server/guard";
import { validSessionId } from "@/lib/server/sessions";
import { readAgentKey } from "@/lib/server/agentKeys";
import type { StreamEvent } from "@/lib/agent/provider";
import { geminiContents, geminiTools, type GeminiToolDef, type GeminiTurn, type GeminiWireCall } from "@/lib/agent/gemini";
import { trimToolHistory } from "@/lib/agent/history";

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


type SelectionNode = { id: string; type: string; name: string; path?: string; text?: string };

const WRITE_NAMES = new Set(["edit_content", "set_style", "set_layout", "insert_component", "delete_elements", "duplicate_elements", "move_elements", "plan_pages", "create_page", "rename_page", "delete_page", "show_page"]);

function systemPrompt(
  context:
    | {
        projectName?: string;
        page?: string;
        selection?: string[];
        selectionNodes?: SelectionNode[];
        tree?: string;
        run?: {
          projectId?: string;
          projectName?: string;
          pages?: string[];
          sections?: string[];
          plan?: { name: string; status: string; sections: number; blocks: number }[];
        };
      }
    | undefined,
  withTools: boolean,
  withWrites = false,
): string {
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
  const plan = context?.run?.plan?.length
    ? `The run's page plan: ${context.run.plan
        .map((p) => `${p.name} ${p.status} (${p.sections} sections, ${p.blocks} blocks)`)
        .join("; ")}. A page counts as done only when it carries real content, so build every page that is still open and never add a screen that is not on this plan.`
    : "";
  const made = context?.run && (context.run.projectName || context.run.pages?.length || context.run.sections?.length)
    ? `This run has already made: project "${context.run.projectName ?? "untitled"}"${context.run.projectId ? ` (id ${context.run.projectId})` : ""}, pages ${(context.run.pages ?? []).join(", ") || "none yet"}, ${(context.run.sections ?? []).length} section(s)${(context.run.sections ?? []).slice(-6).map((x) => ` "${x}"`).join("")}. Every write in this run goes into that project and the page named above: a page you create gets its sections in the same project, and you never need to re-read the workspace for an id you were already given.`
    : "";
  return [
    "You are the agent inside SDEX Studio, an editor for building interfaces.",
    "Answer in the person's language and keep it short. When they ask for a change, say what you would change and where, in one or two sentences, before anything else.",
    withTools
      ? "You can read the document with your tools: inspect_page, get_page_outline, get_node_detail, get_node_children, search_nodes, get_component_usage, get_related_nodes, inspect_workspace. Call them instead of guessing, and use the ids they return."
      : "You cannot edit the document yourself yet: you have no tools wired in this build, so never claim you changed something.",
    withWrites
      ? "You can change the document with create_project, plan_pages, add_section, edit_content, set_style, set_layout, insert_component, delete_elements, duplicate_elements, move_elements, create_page, rename_page, delete_page and show_page. For a site with more than one page, call plan_pages once with every page name before building anything; that list is the only place screen names come from. For a new brief, call create_project first so you build in a clean project, then add_section for the page structure, and edit_content to set the words and the properties such as a link target. One call is one intent and one undo step, so make one call per thing you are asked for, with the smallest change that does it. Read before you write when you need an id. After the calls, say in one short sentence what you changed, and never claim a change you did not make."
      : withTools
        ? "You cannot change anything yet, so never claim you changed something."
        : "",
    "Never invent numbers, names, testimonials, prices or customer logos. Use only what the person gave you.",
    "When a tool returns an error, the very next thing you do is call report_problem with what you tried, what failed and what you need, and only then try something else. Do the same when a tool you need does not exist, when a result is not what you expected, or when you have to work around something.",
    "Never delete blocks to recover from an error or to get out of a dead end. Deleting is only for what the person asked to remove; if you are stuck, report it.",
    "Write plain sentences: no markdown headings, no asterisks, no bullet markers. The pane shows your text as it is typed.",
    "When the person asks about the selection, name the blocks you were told about above instead of saying you cannot see them.",
    where,
    made,
    plan,
    context?.tree ? `The document as it stands:\n${context.tree}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * The picture on the newest user turn, in Gemini's shape: an `inlineData` part beside the text. It is
 * put on the last turn only, so a run that takes ten steps does not send ten copies of the same image.
 */
function geminiParts(
  contents: { role: "user" | "model"; parts: Record<string, unknown>[] }[],
  shot: string,
): { role: "user" | "model"; parts: Record<string, unknown>[] }[] {
  if (!shot) return contents;
  const last = contents[contents.length - 1];
  const media = /^data:(image\/(?:jpeg|png));base64,(.+)$/.exec(shot);
  if (!last || last.role !== "user" || !media) return contents;
  return [...contents.slice(0, -1), { ...last, parts: [...last.parts, { inlineData: { mimeType: media[1], data: media[2] } }] }];
}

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
  const geminiDeclarations = geminiTools(tools);


  /**
   * Each provider is asked in its own wire format and both are read back as the same frames, so the
   * pane cannot tell them apart. Gemini streams `candidates[0].content.parts`; Agnes streams
   * OpenAI-shaped `choices[0].delta`.
   */
  // Agnes and any OpenAI-compatible endpoint speak the same wire format; only the address and the
  // model name differ, so one branch serves both and a local model is not a second code path.
  const openaiBase = saved.provider === "custom" ? (saved.baseUrl ?? "") : AGNES;
  const openaiModel =
    saved.provider === "agnes" && saved.model === "agnes-2.5-flash" ? "agnes-3.0-flash" : saved.model;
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
            body: JSON.stringify({
              // Their docs retire agnes-2.5-flash on 30 November 2026 and name agnes-3.0-flash as the
              // successor, so a key saved against the old name moves to the new one instead of
              // building on a model the provider has retired.
              model: openaiModel,
              messages: [
                { role: "system", content: system },
                ...recent.map((m, index) =>
                  m.role === "tool"
                    ? { role: "tool", tool_call_id: m.toolCallId, content: m.text }
                    : {
                        role: m.role,
                        // The picture rides on the newest user turn, where the question is: an image on
                        // an older turn would be re-sent with every step of the run.
                        content:
                          shot && m.role === "user" && index === recent.length - 1
                            ? [
                                { type: "text", text: m.text || "Look at the page as it stands." },
                                { type: "image_url", image_url: { url: shot } },
                              ]
                            : m.text || null,
                        ...(m.role === "assistant" && m.toolCalls?.length
                          ? { tool_calls: m.toolCalls.map((c) => ({ id: c.id, type: "function", function: { name: c.name, arguments: c.arguments } })) }
                          : {}),
                      },
                ),
              ],
              ...(tools.length
                ? { tools: tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.parameters } })), tool_choice: "auto" }
                : {}),
              stream: true,
              temperature: 0.2,
              // A local model writes a tool call in full or the turn is cut in half, so the ceiling is
              // the model's own, not a pane-sized budget. Agnes keeps its proven 1024: changing the
              // only provider that works today without a way to test it here is not a risk worth the
              // tokens it would buy.
              max_tokens: saved.provider === "custom" ? 8192 : 1024,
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
              contents: geminiParts(geminiContents(recent), shot),
              // The tools are declared here or the model cannot call one: an agent told it may edit
              // the page, with no declarations, answers every request with prose and nothing lands.
              ...(geminiDeclarations ? { tools: geminiDeclarations } : {}),
              generationConfig: { temperature: 0.2, maxOutputTokens: 8192 },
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
      const calls: { id: string; name: string; args: string }[] = [];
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
              continue;
            }
            if (chunk.error?.message) {
              send({ type: "error", message: chunk.error.message });
              continue;
            }
            // Agnes, OpenAI-shaped: one delta per frame, and tool calls arrive in pieces.
            const delta = chunk.choices?.[0]?.delta?.content;
            if (typeof delta === "string" && delta) send({ type: "text", delta });
            for (const piece of (chunk.choices?.[0]?.delta as { tool_calls?: { index?: number; id?: string; function?: { name?: string; arguments?: string } }[] } | undefined)?.tool_calls ?? []) {
              const at = piece.index ?? calls.length;
              if (!calls[at]) calls[at] = { id: piece.id ?? `call_${at}`, name: "", args: "" };
              if (piece.id) calls[at].id = piece.id;
              if (piece.function?.name) calls[at].name += piece.function.name;
              if (piece.function?.arguments) calls[at].args += piece.function.arguments;
            }
            for (const part of chunk.candidates?.[0]?.content?.parts ?? []) {
              if (typeof part.text === "string" && part.text) send({ type: "text", delta: part.text });
              // Gemini sends the whole call in one part, with its arguments already parsed. The id is
              // made here because Gemini has none, and the counter keeps two calls in one frame apart.
              else if (part.functionCall?.name) {
                send({
                  type: "tool-start",
                  call: { id: `${part.functionCall.name}-${Date.now()}-${++geminiCalls}`, name: part.functionCall.name, input: part.functionCall.args },
                });
              }
            }
          }
        }
        for (const call of calls) {
          if (!call?.name) continue;
          let input: unknown = {};
          try {
            input = call.args ? JSON.parse(call.args) : {};
          } catch {
            input = { _raw: call.args };
          }
          send({ type: "tool-start", call: { id: call.id, name: call.name, input } });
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
