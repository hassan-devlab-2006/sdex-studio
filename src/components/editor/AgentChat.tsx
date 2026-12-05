"use client";

/**
 * The in-product chat.
 *
 * A pane docked on the right: the agent at the top, the conversation under it, the composer at the
 * bottom. It is built against `ModelProvider` and nothing else, so the day a model is connected the
 * only thing that changes is the header line and what happens after the send button.
 *
 * What is drawn here is the whole shape of a turn: the words as they stream, the tool calls the
 * model asks for and what came back from them, a turn that failed, and a composer that stays locked
 * while a turn is in flight. With no provider connected, a send keeps the message and says so,
 * rather than inventing a reply.
 */

import { useEffect, useRef, useState } from "react";
import { NO_PROVIDER_LINE, providerRegistry, type ChatTurn, type StreamEvent, type ToolCall, type WireMessage } from "@/lib/agent/provider";
import { buildContext, READ_TOOLS, runRead, type ToolContext } from "@/lib/agent/tools";
import { RunLog } from "@/lib/agent/dispatcher";
import { postReport, REPORT_TOOL, type AgentNote } from "@/lib/agent/reports";
import { WRITE_TOOLS, runWrite } from "@/lib/agent/writeTools";
import { useSelectionIds } from "@/lib/editor/selectionStore";
import { clearKey, connectIfSaved, saveKey, serverProvider, PROVIDERS } from "@/lib/agent/remote";
import { Icon } from "./Icon";
import { Environment } from "./Environment";

type Props = {
  /** Who the person is talking to, from the crew: a name and what it is. */
  agentName: string;
  agentKind: string;
  /** What the agent is looking at, sent with every turn. The selection is read live below. */
  context: { projectId: string; projectName: string; page: string };
  /** The workspace the tools read and write, built at call time so it is never stale. */
  toolContext: () => ToolContext;
  /** Turns block ids into what those blocks are, so the agent can name what the person picked. */
  describeNodes: (ids: string[]) => { id: string; type: string; name: string; path: string; text?: string }[];
  /**
   * The width the properties column is holding, so the pane sits beside it instead of on top of it.
   * The chat never takes canvas space: a person building by hand keeps every pixel of the page.
   */
  rightInset: number;
  onClose: () => void;
};

const uid = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function toolLine(name: string): string {
  const clean = name.replace(/[_.]/g, " ");
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function ToolCard({ call }: { call: ToolCall }) {
  const [open, setOpen] = useState(false);
  const dot = call.state === "running" ? "bg-[var(--accent)] animate-pulse" : call.state === "error" ? "bg-[var(--danger)]" : "bg-[#3f9f6f]";
  return (
    <div className="mt-2 overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-1)]" data-testid="chat-tool">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex h-[30px] w-full items-center gap-2 px-2.5 text-start">
        <span aria-hidden className={`h-[6px] w-[6px] flex-none rounded-full ${dot}`} />
        <span className="truncate font-mono text-[length:var(--text-xs)] text-[color:var(--fg-2)]">{toolLine(call.name)}</span>
        <span className="ml-auto text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
          {call.state === "running" ? "running" : call.state === "error" ? "failed" : "done"}
        </span>
        <span aria-hidden className="text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <div className="border-t border-[color:var(--line-1)] px-2.5 py-2">
          {call.input !== undefined && (
            <>
              <p className="text-[length:var(--text-xs)] font-semibold text-[color:var(--fg-3)]">Sent</p>
              <pre className="mt-1 max-h-[120px] overflow-auto whitespace-pre-wrap break-words font-mono text-[length:var(--text-xs)] leading-[1.5] text-[color:var(--fg-2)]">{JSON.stringify(call.input, null, 1)}</pre>
            </>
          )}
          {(call.result !== undefined || call.error) && (
            <>
              <p className="mt-2 text-[length:var(--text-xs)] font-semibold text-[color:var(--fg-3)]">{call.error ? "Failed" : "Returned"}</p>
              <pre className="mt-1 max-h-[160px] overflow-auto whitespace-pre-wrap break-words font-mono text-[length:var(--text-xs)] leading-[1.5] text-[color:var(--fg-2)]">{call.error ?? JSON.stringify(call.result, null, 1)}</pre>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * The pane shows the answer as typed, so markdown emphasis would appear as literal asterisks. The
 * prompt asks for plain sentences; this removes the marks anyway when a model writes them.
 */
function plain(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "\u2022 ");
}

export function AgentChat({ agentName, agentKind, context, describeNodes, toolContext, rightInset, onClose }: Props) {
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  /** The turn in flight, so it can be stopped. Nothing else writes through it. */
  const abortRef = useRef<AbortController | null>(null);
  /** When the last thing arrived from the model: the liveness clock the pane watches. */
  const lastEventRef = useRef(Date.now());
  /** The turn in flight, so the watchdog marks the right one. */
  const liveTurnRef = useRef<string | null>(null);
  /** What this run has made. Told to the model every step instead of asking it to remember ids. */
  const runRef = useRef<{ projectId?: string; projectName?: string; pages: string[]; sections: string[] }>({ pages: [], sections: [] });
  const provider = providerRegistry.get();
  /** What this session is connected to, or null. Set from the server, never from the browser. */
  const [conn, setConn] = useState<{ label: string; model: string } | null>(provider ? { label: provider.label, model: provider.model } : null);
  const [keyDraft, setKeyDraft] = useState("");
  const [keyBusy, setKeyBusy] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void connectIfSaved().then((m) => {
      if (live) setConn(m ? { label: m.label, model: m.model } : null);
    });
    return () => {
      live = false;
    };
  }, []);
  /**
   * In a development build only, the registry is reachable from the page so a probe can drive the
   * streaming and tool-call display with a stub. `process.env.NODE_ENV` is compiled to a constant,
   * so this branch does not exist in a production bundle and nothing can register a provider there.
   */
  if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
    (window as unknown as { __forgeProviders?: typeof providerRegistry }).__forgeProviders = providerRegistry;
  }
  const selection = useSelectionIds(context.projectId);

  /**
   * Escape while a turn is streaming stops the turn and leaves the pane open: closing the pane under
   * a running request would leave it writing into a component that is gone.
   */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !abortRef.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      stop();
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => window.removeEventListener("keydown", onKey, { capture: true });
  });

  /**
   * Where the pane sits: against the properties column, measured, not against the window edge.
   * The properties column is the only docked panel and the pane must never cover it, so it reads
   * that panel's own left edge and follows it when the panel is resized.
   */
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    const place = () => {
      const panel = document.querySelector('aside[aria-label="Properties"]');
      const edge = panel ? panel.getBoundingClientRect().left : window.innerWidth - rightInset;
      setLeft(Math.max(8, Math.round(edge - 12 - 360)));
    };
    place();
    const settle = setTimeout(place, 80);
    window.addEventListener("resize", place);
    return () => {
      clearTimeout(settle);
      window.removeEventListener("resize", place);
    };
  }, [rightInset]);

  // The newest line is the one being written, so the list stays with it.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns]);

  function stop() {
    abortRef.current?.abort();
  }

  // The tool context is read fresh at every step: a run that creates a project must edit the new
  // one on its next call, not the project that was open when the person pressed send.
  const contextRef = useRef(toolContext);
  contextRef.current = toolContext;

  function patchTurn(id: string, patch: (turn: ChatTurn) => ChatTurn) {
    setTurns((prev) => prev.map((t) => (t.id === id ? patch(t) : t)));
  }

  function patchTool(turnId: string, callId: string, patch: (call: ToolCall) => ToolCall) {
    patchTurn(turnId, (turn) => ({ ...turn, tools: (turn.tools ?? []).map((c) => (c.id === callId ? patch(c) : c)) }));
  }

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    await submit(text);
  }

  /** One turn, from a message already in hand. Resume comes back through here. */
  async function submit(text: string) {
    if (!text || busy) return;
    const mine: ChatTurn = { id: uid(), role: "user", text, at: Date.now() };
    const reply: ChatTurn = { id: uid(), role: "assistant", text: "", at: Date.now(), streaming: true, tools: [] };
    const history = [...turns, mine];
    setTurns([...history, reply]);
    liveTurnRef.current = reply.id;
    lastEventRef.current = Date.now();

    // The run records itself as events from the first moment, so a stop can say what landed.
    const log = new RunLog(reply.id, new Set(WRITE_TOOLS.map((t) => t.name)));

    const active = providerRegistry.get();
    if (!active) {
      // Nothing to send to: the message stays, the reply explains itself and stops streaming.
      patchTurn(reply.id, (t) => ({ ...t, streaming: false, error: NO_PROVIDER_LINE }));
      return;
    }

    setBusy(true);
    const onEvent = (event: StreamEvent) => {
      lastEventRef.current = Date.now();
      if (event.type === "text") {
        log.push({ type: "assistant.text.delta", delta: event.delta });
        patchTurn(reply.id, (t) => ({ ...t, text: t.text + event.delta }));
      }
      else if (event.type === "tool-start") {
        log.push({ type: "tool.started", callId: event.call.id, name: event.call.name });
        log.push({ type: "tool.arguments", callId: event.call.id, input: event.call.input });
        patchTurn(reply.id, (t) => {
          const tools = t.tools ?? [];
          if (tools.some((c) => c.id === event.call.id)) return t;
          return { ...t, tools: [...tools, { id: event.call.id, name: event.call.name, input: event.call.input, state: "running" }] };
        });
      }
      else if (event.type === "tool-result") patchTool(reply.id, event.id, (c) => ({ ...c, state: event.error ? "error" : "done", result: event.result, error: event.error }));
      else if (event.type === "error") patchTurn(reply.id, (t) => ({ ...t, streaming: false, error: event.message }));
      else if (event.type === "done") patchTurn(reply.id, (t) => ({ ...t, streaming: false }));
    };
    const controller = new AbortController();
    abortRef.current = controller;
    /**
     * The turn is a small loop: ask, run the tools the model asked for, ask again with their answers,
     * until it stops asking. Each tool is executed against the live editor, and a stop between two
     * steps leaves everything already applied in place.
     */
    const wire: WireMessage[] = history.map((t) => ({ role: t.role, text: t.text }));
    // A turn has a ceiling of ten steps. Hitting it is not a finish, so the turn has to say so
    // instead of going quiet: a run that simply stops reads as the app being broken.
    let stepsRun = 0;
    let cutOff = false;
    try {
      for (let step = 0; step < 10; step++) {
        stepsRun = step + 1;
        cutOff = false;
        if (controller.signal.aborted) break;
        const calls: { id: string; name: string; input: unknown }[] = [];
        let streamError: string | null = null;
        const landed = new Map<string, ReturnType<typeof runWrite>>();
        // A free tier that blinks is not the end of a run: back off, keep what is already applied,
        // and ask the same step again. Everything the model planned stays in the wire.
        for (let attempt = 0; ; attempt++) {
          // A step that goes quiet is abandoned and retried: a hung connection must not look like
          // a finished run. The pane shows the stall while this happens.
          // A retried step starts clean: the same tool-start arriving twice must not be applied
          // twice, and its early write must not be kept from the previous attempt.
          calls.length = 0;
          landed.clear();
          const attemptCtl = new AbortController();
          const stopOnIdle = setInterval(() => {
            if (Date.now() - lastEventRef.current > 75000) attemptCtl.abort();
          }, 5000);
          try {
            await active.stream(
          {
            messages: wire,
            context: {
              ...context,
              run: runRef.current,
              selection,
              selectionNodes: describeNodes(selection),
              // Built fresh each step: after a write the tree the model should see is the new one.
              // Over the budget, buildContext sends the outline and says so instead of the whole tree.
              ...(() => {
                const built = buildContext(contextRef.current(), `${window.innerWidth}x${window.innerHeight}`);
                return { tree: built.text, treeMode: built.mode, treeTokens: built.tokens };
              })(),
            },
            tools: [...READ_TOOLS, ...WRITE_TOOLS, REPORT_TOOL],
            signal: attemptCtl.signal,
          },
              (event) => {
                if (event.type === "tool-start") {
                  calls.push({ id: event.call.id, name: event.call.name, input: event.call.input });
                  // The centre pane is the point: a write lands on the canvas the moment its call
                  // arrives, not when the turn ends. The outcome is kept so the loop below answers
                  // the model with what actually happened instead of writing a second time.
                  if (WRITE_TOOLS.some((t) => t.name === event.call.name)) {
                    const early = runWrite(event.call.name, (event.call.input ?? {}) as Record<string, unknown>, contextRef.current());
                    landed.set(event.call.id, early);
                  }
                }
                if (event.type === "error") streamError = event.message;
                onEvent(event);
              },
            );
            // The route reports a provider refusal as an error event, so a retryable one is thrown
            // here to reach the backoff below instead of ending the turn.
            if (streamError) throw new Error(streamError);
            break;
          } catch (error) {
            clearInterval(stopOnIdle);
            const message = error instanceof Error ? error.message : String(error);
            const wentQuiet = !controller.signal.aborted && /abort/i.test(message);
            const transient = wentQuiet || /\b(429|503|rate limit|too many requests|no_available_workers|service unavailable|overloaded)\b/i.test(message);
            if (!transient || attempt >= 4 || controller.signal.aborted) throw error;
            if (wentQuiet) lastEventRef.current = Date.now();
            const wait = Math.min(30000, 2000 * 2 ** attempt);
            patchTurn(reply.id, (t) => ({ ...t, retryIn: Math.ceil(wait / 1000) }));
            await new Promise((resolve) => setTimeout(resolve, wait));
            patchTurn(reply.id, (t) => ({ ...t, retryIn: undefined }));
          }
        }
        if (controller.signal.aborted || !calls.length) break;
        const ctx = contextRef.current();
        wire.push({
          role: "assistant",
          text: "",
          toolCalls: calls.map((c) => ({ id: c.id, name: c.name, arguments: JSON.stringify(c.input ?? {}) })),
        });
        for (const call of calls) {
          if (controller.signal.aborted) break;
          const args = (call.input ?? {}) as Record<string, unknown>;
          if (call.name === "report_problem") {
            // The agent's complaint about the editor is shown in the conversation and kept on the
            // server. It changes nothing in the document, so it is not a write and has no undo step.
            const note: AgentNote = {
              ...(typeof args.tool === "string" && args.tool ? { tool: args.tool } : {}),
              tried: String(args.tried ?? "").slice(0, 1200) || "not said",
              failed: String(args.failed ?? "").slice(0, 1200) || "not said",
              need: String(args.need ?? "").slice(0, 1200) || "not said",
            };
            void postReport(note);
            patchTurn(reply.id, (t) => ({ ...t, notes: [...(t.notes ?? []), note] }));
            log.push({ type: "tool.result", callId: call.id, result: { reported: true } });
            patchTool(reply.id, call.id, (c) => ({ ...c, state: "done", result: { reported: true } }));
            continue;
          }
          // A write goes through the editor's commit, so it is one undo step and the tree the next
          // call reads is the tree the last one wrote.
          const outcome = landed.get(call.id) ?? (WRITE_TOOLS.some((t) => t.name === call.name) ? runWrite(call.name, args, ctx) : runRead(call.name, args, ctx));
          if (outcome.ok) log.push({ type: "tool.result", callId: call.id, result: outcome.result });
          else log.push({ type: "tool.failed", callId: call.id, error: outcome.error });
          if (outcome.ok) {
            const r = (outcome.result ?? {}) as Record<string, unknown>;
            if (call.name === "create_project") {
              if (typeof r.project === "string") runRef.current.projectId = r.project;
              if (typeof r.name === "string") runRef.current.projectName = r.name;
            } else if (call.name === "create_page" && typeof args.name === "string") {
              runRef.current.pages.push(args.name);
            } else if (call.name === "add_section") {
              runRef.current.sections.push(String(args.preset ?? "section"));
            }
          }
          patchTool(reply.id, call.id, (c) => ({
            ...c,
            state: outcome.ok ? "done" : "error",
            result: outcome.ok ? outcome.result : undefined,
            error: outcome.ok ? undefined : outcome.error,
          }));
          const payload = JSON.stringify(outcome.ok ? outcome.result : { error: outcome.error });
          wire.push({
            role: "tool",
            toolCallId: call.id,
            // A tool answer is cut here rather than dropped: a huge outline is still usable in part,
            // and the model can ask again for the piece it needs.
            text: payload.length > 6000 ? `${payload.slice(0, 6000)}… (cut at 6000 characters; ask for a smaller piece)` : payload,
          });
        }
        // Still asking for tools at the end of a step means there is more to do than ten steps allow.
        cutOff = calls.length > 0;
      }
      if (cutOff && !controller.signal.aborted) {
        patchTurn(reply.id, (t) => ({
          ...t,
          text: `${t.text ? `${t.text}\n\n` : ""}I stopped after ${stepsRun} steps with work still in progress. Say continue and I will carry on from where I stopped.`,
        }));
      }
    } catch (error) {
      // A stop is not a failure: what arrived stays, marked as stopped, with no error under it.
      if (controller.signal.aborted) patchTurn(reply.id, (t) => ({ ...t, streaming: false, stopped: true }));
      else patchTurn(reply.id, (t) => ({ ...t, streaming: false, error: error instanceof Error ? error.message : "The turn did not finish." }));
    } finally {
      abortRef.current = null;
      liveTurnRef.current = null;
      if (controller.signal.aborted) log.cancel();
      else log.complete();
      // A stop reports what landed and what was still in flight, counted from the run's own events.
      const settled = log.events.filter((e) => e.type === "tool.result" || e.type === "tool.failed").length;
      const started = log.events.filter((e) => e.type === "tool.started").length;
      patchTurn(reply.id, (t) => ({
        ...(t.stopped ? t : { ...t, streaming: false }),
        events: log.events,
        applied: log.changes,
        pending: Math.max(0, started - settled),
      }));
      setBusy(false);
    }
  }

  // A run that goes quiet must say so: the pane marks the turn stalled, and the step retries itself.
  useEffect(() => {
    const id = setInterval(() => {
      const turnId = liveTurnRef.current;
      if (!turnId) return;
      const quiet = Date.now() - lastEventRef.current > 30000;
      patchTurn(turnId, (t) => (Boolean(t.stalled) === quiet ? t : { ...t, stalled: quiet }));
    }, 2000);
    return () => clearInterval(id);
  }, []);

  const what = `${context.projectName} · ${context.page}`;
  // Fixed, not in the flow: the previews keep their size, the properties column keeps its width,
  // and the pane sits in the gap beside that column with the toolbar and status bar clear.
  return (
    <aside
      aria-label="Agent chat"
      data-testid="agent-chat"
      style={left === null ? { right: rightInset + 10, top: 52, bottom: 52 } : { left, top: 52, bottom: 52 }}
      className="fixed z-30 flex w-[360px] flex-col overflow-hidden rounded-[var(--radius-md)] border border-[color:var(--line-2)] bg-[var(--bg-1)] shadow-[0_18px_60px_rgba(0,0,0,0.55)]"
    >
      <div className="flex h-9 flex-none items-center gap-2 border-b border-[color:var(--line-2)] px-3" data-testid="chat-header">
        <span aria-hidden className={`h-[7px] w-[7px] flex-none rounded-full ${conn ? "bg-[#3f9f6f]" : "bg-[var(--fg-3)]"}`} />
        <span className="truncate text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-1)]">{agentName}</span>
        <span className="truncate text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{conn ? `${conn.label} · ${conn.model}` : agentKind}</span>
        <button type="button" onClick={onClose} aria-label="Close chat" className="ml-auto flex h-[24px] w-[24px] flex-none items-center justify-center rounded-[var(--radius-sm)] text-[color:var(--fg-3)] hover:bg-[var(--bg-4)] hover:text-white">
          <Icon name="close" size={13} />
        </button>
      </div>

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-3" data-testid="chat-list">
        {turns.length === 0 && (
          <div className="mt-6 rounded-[var(--radius-md)] border border-[color:var(--line-1)] bg-[var(--bg-2)] p-3">
            <p className="text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-1)]">Ask for a change in words</p>
            <p className="mt-1 text-[length:var(--text-sm)] leading-[1.55] text-[color:var(--fg-3)]">
              The agent sees what you have selected and the page you are on. Ask it to rewrite a section, add a block, or explain what it would change before it does.
            </p>
            <p className="mt-2 font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{what}</p>
          </div>
        )}
        {turns.map((turn) => (
          <div key={turn.id} className={turn.role === "user" ? "mb-3 flex justify-end" : "mb-3"} data-testid={`chat-${turn.role}`}>
            {turn.role === "user" ? (
              <div className="max-w-[86%] rounded-[var(--radius-md)] rounded-br-[3px] bg-[var(--bg-4)] px-2.5 py-1.5 text-[length:var(--text-sm)] leading-[1.55] text-[color:var(--fg-1)]">{turn.text}</div>
            ) : (
              <div className="text-[length:var(--text-sm)] leading-[1.6] text-[color:var(--fg-2)]">
                {turn.text && <p className="whitespace-pre-wrap">{plain(turn.text)}{turn.streaming && <span aria-hidden className="ml-0.5 inline-block h-[12px] w-[2px] translate-y-[2px] animate-pulse bg-[var(--fg-2)]" />}</p>}
                {(turn.tools ?? []).map((call) => <ToolCard key={call.id} call={call} />)}
                {(turn.notes ?? []).map((note, i) => (
                  <div key={`${turn.id}-note-${i}`} data-testid="chat-note" className="mt-1.5 rounded-[var(--radius-sm)] border border-[color:var(--line-2)] bg-[var(--bg-2)] px-2 py-1.5 text-[length:var(--text-xs)] leading-[1.5] text-[color:var(--fg-2)]">
                    <span className="text-[color:var(--fg-1)]">Agent feedback{note.tool ? ` · ${note.tool}` : ""}</span>
                    <div>I tried: {note.tried}</div>
                    <div>What failed: {note.failed}</div>
                    <div>What I need: {note.need}</div>
                  </div>
                ))}
                {turn.stalled && (
                  <p className="mt-1 flex items-center gap-2 text-[length:var(--text-xs)] text-[color:var(--fg-3)]" data-testid="chat-stalled">
                    The run has gone quiet. Retrying on its own.
                    <button type="button" data-testid="chat-resume" onClick={() => void submit("continue")} className="underline decoration-[color:var(--line-2)] underline-offset-2 hover:text-[color:var(--fg-1)]">
                      Resume
                    </button>
                  </p>
                )}
                {turn.stopped && !turn.error && (
                  <p className="mt-1 text-[length:var(--text-xs)] text-[color:var(--fg-3)]" data-testid="chat-stopped">
                    Stopped
                    {typeof turn.applied === "number" ? ` \u00b7 ${turn.applied} ${turn.applied === 1 ? "change" : "changes"} applied` : ""}
                    {turn.pending ? ` \u00b7 ${turn.pending} pending` : ""}
                  </p>
                )}
                {turn.error && <p className="mt-1.5 rounded-[var(--radius-sm)] border border-[color:var(--line-1)] bg-[var(--bg-2)] px-2 py-1.5 text-[length:var(--text-xs)] leading-[1.5] text-[color:var(--fg-3)]">{turn.error}</p>}
                {!turn.text && !turn.error && turn.streaming && <p className="text-[length:var(--text-sm)] text-[color:var(--fg-3)]">Thinking…</p>}
              </div>
            )}
          </div>
        ))}
      </div>

      {!conn && (
        <div className="flex-none border-t border-[color:var(--line-2)] bg-[var(--bg-2)] p-2.5" data-testid="chat-connect">
          <p className="text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-1)]">Connect a model</p>
          <p className="mt-1 text-[length:var(--text-xs)] leading-[1.5] text-[color:var(--fg-3)]">
            Paste a key from Google AI Studio (starts with AIza) or from Agnes AI (starts with sk-). It is kept on the server for this session, never in this browser, and no message ever carries it.
          </p>
          <div className="mt-2 flex gap-1.5">
            <input
              type="password"
              aria-label="Model API key"
              data-testid="chat-key"
              value={keyDraft}
              onChange={(e) => { setKeyDraft(e.target.value); setKeyError(null); }}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => { if (e.key === "Enter") void (async () => { setKeyBusy(true); const r = await saveKey(keyDraft); setKeyBusy(false); if (r.ok) { const id = r.provider ?? "gemini"; providerRegistry.set(serverProvider(id, r.model ?? "gemini")); setConn({ label: PROVIDERS[id].label, model: r.model ?? "gemini" }); setKeyDraft(""); } else setKeyError(r.error ?? "the key was refused"); })(); }}
              placeholder="AIza… or sk-…"
              autoComplete="off"
              spellCheck={false}
              className="h-[28px] min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-1)] px-2 font-mono text-[length:var(--text-xs)] text-[color:var(--fg-1)] outline-none focus:border-[color:var(--line-2)]"
            />
            <button
              type="button"
              data-testid="chat-key-save"
              disabled={keyBusy || !keyDraft.trim()}
              onClick={async () => {
                setKeyBusy(true);
                const r = await saveKey(keyDraft);
                setKeyBusy(false);
                if (r.ok) { const id = r.provider ?? "gemini"; providerRegistry.set(serverProvider(id, r.model ?? "gemini")); setConn({ label: PROVIDERS[id].label, model: r.model ?? "gemini" }); setKeyDraft(""); } else setKeyError(r.error ?? "the key was refused");
              }}
              className="h-[28px] flex-none rounded-[var(--radius-sm)] border border-[color:var(--fg-1)] bg-[var(--fg-1)] px-2.5 text-[length:var(--text-sm)] font-semibold text-[color:var(--bg-0)] hover:bg-white disabled:opacity-35"
            >
              {keyBusy ? "Checking…" : "Save"}
            </button>
          </div>
          {keyError && <p className="mt-1.5 text-[length:var(--text-xs)] leading-[1.45] text-[color:var(--danger)]" data-testid="chat-key-error">{keyError}</p>}
        </div>
      )}
      {conn && (
        <p className="flex-none px-2.5 pt-2 text-[length:var(--text-xs)] text-[color:var(--fg-3)]">
          {`${conn.label} · ${conn.model}`}
          <button type="button" onClick={() => void clearKey().then(() => { providerRegistry.set(null); setConn(null); })} className="ml-2 underline decoration-[color:var(--line-2)] underline-offset-2 hover:text-[color:var(--fg-2)]" data-testid="chat-key-forget">
            Forget this key
          </button>
        </p>
      )}
      <Environment />
      <div className="flex-none border-t border-[color:var(--line-2)] p-2.5">
        <div className="rounded-[var(--radius-md)] border border-[color:var(--bg-4)] bg-[var(--bg-2)] focus-within:border-[color:var(--line-2)]">
          <textarea
            aria-label="Message the agent"
            data-testid="chat-composer"
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="Describe the change you want"
            className="block max-h-[160px] min-h-[52px] w-full resize-none bg-transparent px-2.5 pt-2 text-[length:var(--text-sm)] leading-[1.5] text-[color:var(--fg-1)] outline-none placeholder:text-[color:var(--fg-3)]"
          />
          <div className="flex items-center gap-1.5 px-2 pb-2">
            <span className="truncate font-mono text-[length:var(--text-xs)] text-[color:var(--fg-3)]">{selection.length ? `${selection.length} selected` : "page"}</span>
            {busy ? (
              <button
                type="button"
                onClick={stop}
                data-testid="chat-stop"
                title="Stop this turn: what has arrived stays, and nothing is written to the page"
                className="ml-auto flex h-[26px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[color:var(--danger)] bg-[var(--bg-2)] px-2.5 text-[length:var(--text-sm)] font-semibold text-[color:var(--fg-1)] hover:bg-[var(--bg-3)]"
              >
                Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void send()}
                disabled={!draft.trim()}
                data-testid="chat-send"
                className="ml-auto flex h-[26px] items-center gap-1.5 rounded-[var(--radius-sm)] border border-[color:var(--fg-1)] bg-[var(--fg-1)] px-2.5 text-[length:var(--text-sm)] font-semibold text-[color:var(--bg-0)] hover:bg-white disabled:opacity-35"
              >
                Send
                <span className="font-mono text-[length:var(--text-xs)] opacity-70">⏎</span>
              </button>
            )}
          </div>
        </div>
        <p className="mt-1.5 px-0.5 text-[length:var(--text-xs)] leading-[1.4] text-[color:var(--fg-3)]">
          {conn ? "Enter sends, Shift+Enter starts a new line." : NO_PROVIDER_LINE}
        </p>
      </div>
    </aside>
  );
}
