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
import { buildContext, READ_TOOLS, runRead, screens, type ToolContext } from "@/lib/agent/tools";
import { afterStep, planStatus, startPlan, syncPlan, type PlanRun } from "@/lib/agent/plan";
import { runWithPlan } from "@/lib/agent/run";
import { RunLog } from "@/lib/agent/dispatcher";
import { runTurn, type TurnOutcome } from "@/lib/agent/turn";
import { postReport, REPORT_TOOL, type AgentNote } from "@/lib/agent/reports";
import { WRITE_TOOLS, runWrite } from "@/lib/agent/writeTools";
import { useSelectionIds } from "@/lib/editor/selectionStore";
import { clearKey, connectIfSaved, saveKey, serverProvider, PROVIDERS } from "@/lib/agent/remote";
import { GHOST_STEP_EVENT, type GhostStep } from "@/lib/agent/ghostCursorState";
import { canSee, captureWindow, setVision, visionOn } from "@/lib/agent/screenshot";
import { ACTIVITY_EVENT } from "./LiveAgentBadge";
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

/**
 * What the canvas should light up for a write that just landed: the block it touched and what it did
 * to it. The answer comes from the tool's own result first, because that is the id the document
 * really has, and from the arguments only when the result carries no id.
 */
function activityFor(name: string, args: Record<string, unknown>, result: Record<string, unknown>): { nodeId: string; action: string } | null {
  const first = (value: unknown) => (Array.isArray(value) && typeof value[0] === "string" ? value[0] : "");
  const text = (value: unknown) => (typeof value === "string" && value ? value : "");
  const nodeId =
    text(result.id) ||
    text(result.changed) ||
    first(result.copies) ||
    first(result.moved) ||
    first(result.deleted) ||
    first(args.node_ids) ||
    text(args.node_id) ||
    text(args.parent_id);
  if (!nodeId) return null;
  const action =
    name === "insert_component" || name === "add_section" || name === "duplicate_elements"
      ? "add"
      : name === "delete_elements" || name === "delete_page"
        ? "remove"
        : name === "plan_pages" || name === "create_page"
          ? "replace"
          : "edit";
  return { nodeId, action };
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
  const runRef = useRef<{ projectId?: string; projectName?: string; pages: string[]; sections: string[]; plan?: PlanRun }>({ pages: [], sections: [] });
  const provider = providerRegistry.get();
  /** What this session is connected to, or null. Set from the server, never from the browser. */
  const [conn, setConn] = useState<{ label: string; model: string } | null>(provider ? { label: provider.label, model: provider.model } : null);
  const [keyDraft, setKeyDraft] = useState("");
  /** A custom endpoint: the person says where it is and which model, so a local model can be used. */
  const [customOpen, setCustomOpen] = useState(false);
  /** The agent's eyes: off unless the person turns them on, because every turn then carries an image. */
  const [eyes, setEyes] = useState(true);
  useEffect(() => setEyes(visionOn()), []);
  const [baseDraft, setBaseDraft] = useState("http://localhost:11434/v1");
  const [modelDraft, setModelDraft] = useState("");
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
    flushText();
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

  /**
   * Streaming text arrives one token at a time, and one setState per token means one React render per
   * token: the reply is written faster than the screen refreshes, so most of those renders are thrown
   * away. Deltas are collected and flushed once per frame instead, and anything else that arrives in
   * between (a tool call, the end of the turn) flushes first so the order on screen never changes.
   */
  const textBuffer = useRef<{ id: string; text: string } | null>(null);
  const textFrame = useRef(0);
  function flushText() {
    if (textFrame.current) {
      cancelAnimationFrame(textFrame.current);
      textFrame.current = 0;
    }
    const buffered = textBuffer.current;
    textBuffer.current = null;
    if (!buffered || !buffered.text) return;
    const add = buffered.text;
    patchTurn(buffered.id, (t) => ({ ...t, text: t.text + add }));
  }
  function queueText(id: string, delta: string) {
    const buffered = textBuffer.current;
    textBuffer.current = buffered && buffered.id === id ? { id, text: buffered.text + delta } : { id, text: delta };
    if (!textFrame.current) {
      textFrame.current = requestAnimationFrame(() => {
        textFrame.current = 0;
        flushText();
      });
    }
  }

  /**
   * The canvas follows the agent. A write that lands lights the block it touched: the live badge pins
   * to it and the ghost cursor moves to it, so a run is something the person watches happen on their
   * own page instead of a pane scrolling beside a document that changes by itself. Both fade on their
   * own a moment after the last write, so a finished run leaves the canvas clean.
   */
  const activityTimer = useRef(0);
  const lastLit = useRef<{ projectId: string; nodeId: string } | null>(null);
  function lightUp(name: string, args: Record<string, unknown>, result: Record<string, unknown>) {
    const lit = activityFor(name, args, result);
    if (!lit) return;
    const projectId = contextRef.current().activeProject.id;
    lastLit.current = { projectId, nodeId: lit.nodeId };
    window.dispatchEvent(new CustomEvent(ACTIVITY_EVENT, { detail: lit }));
    const step: GhostStep = {
      toolName: name,
      label: toolLine(name),
      phase: "acting",
      tier: lit.action === "remove" ? "destructive" : "risky",
      target: { projectId, nodeId: lit.nodeId },
    };
    window.dispatchEvent(new CustomEvent<GhostStep>(GHOST_STEP_EVENT, { detail: step }));
    window.clearTimeout(activityTimer.current);
    activityTimer.current = window.setTimeout(clearActivity, 2600);
  }
  function clearActivity() {
    window.clearTimeout(activityTimer.current);
    const lit = lastLit.current;
    lastLit.current = null;
    window.dispatchEvent(new CustomEvent(ACTIVITY_EVENT, { detail: null }));
    if (lit) {
      const step: GhostStep = { toolName: "idle", label: "", phase: "idle", target: { projectId: lit.projectId, nodeId: lit.nodeId } };
      window.dispatchEvent(new CustomEvent<GhostStep>(GHOST_STEP_EVENT, { detail: step }));
    }
  }

  async function send() {
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    await submit(text);
  }

  /**
   * Connect a model. A pasted key names its own provider; a custom endpoint cannot, so when that
   * block is open the address and the model go with the request and the key may be empty, which is
   * what a model running on this machine needs.
   */
  async function connect() {
    if (keyBusy) return;
    if (customOpen && !modelDraft.trim()) {
      setKeyError("the model name is required: it is what the endpoint will be asked for");
      return;
    }
    setKeyBusy(true);
    setKeyError(null);
    const r = await saveKey(keyDraft, customOpen ? { provider: "custom", baseUrl: baseDraft.trim(), model: modelDraft.trim() } : undefined);
    setKeyBusy(false);
    if (!r.ok) {
      setKeyError(r.error ?? "the key was refused");
      return;
    }
    const id = r.provider ?? "gemini";
    providerRegistry.set(serverProvider(id, r.model ?? "gemini"));
    setConn({ label: PROVIDERS[id].label, model: r.model ?? "gemini" });
    setKeyDraft("");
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
    // A plan belongs to the turn that made it. A new message starts a new run, and a run that has
    // no plan is held to the pages it creates, so nothing here can go stale against the document.
    runRef.current.plan = undefined;

    const active = providerRegistry.get();
    if (!active) {
      // Nothing to send to: the message stays, the reply explains itself and stops streaming.
      patchTurn(reply.id, (t) => ({ ...t, streaming: false, error: NO_PROVIDER_LINE }));
      return;
    }

    setBusy(true);
    // One picture per turn, taken before the first step: the steps of a run edit the page, and the
    // agent should be looking at what the person asked about, not at its own half-finished work.
    const shot = eyes ? await captureWindow() : null;
    const onEvent = (event: StreamEvent) => {
      lastEventRef.current = Date.now();
      if (event.type === "text") {
        log.push({ type: "assistant.text.delta", delta: event.delta });
        queueText(reply.id, event.delta);
      }
      else if (event.type === "tool-start") {
        // Whatever the model said before it made the call belongs above the card, so it lands first.
        flushText();
        log.push({ type: "tool.started", callId: event.call.id, name: event.call.name });
        log.push({ type: "tool.arguments", callId: event.call.id, input: event.call.input });
        patchTurn(reply.id, (t) => {
          const tools = t.tools ?? [];
          if (tools.some((c) => c.id === event.call.id)) return t;
          return { ...t, tools: [...tools, { id: event.call.id, name: event.call.name, input: event.call.input, state: "running" }] };
        });
      }
      else if (event.type === "tool-result") patchTool(reply.id, event.id, (c) => ({ ...c, state: event.error ? "error" : "done", result: event.result, error: event.error }));
      else if (event.type === "error") {
        flushText();
        patchTurn(reply.id, (t) => ({ ...t, streaming: false, error: event.message }));
      }
      else if (event.type === "done") {
        flushText();
        patchTurn(reply.id, (t) => ({ ...t, streaming: false }));
      }
    };
    const controller = new AbortController();
    abortRef.current = controller;
    /**
     * The turn is a small loop: ask, run the tools the model asked for, ask again with their answers,
     * until it stops asking. Each tool is executed against the live editor, and a stop between two
     * steps leaves everything already applied in place.
     */
    const wire: WireMessage[] = history.map((t) => ({ role: t.role, text: t.text }));
    let outcome: TurnOutcome = { end: "failed", stepsRun: 0, toolFailures: 0, error: "The turn did not finish." };
    try {
      const pass = (maxSteps?: number) =>
        runTurn({
        signal: controller.signal,
        wire,
        stream: (messages, signal, emit) =>
          active.stream(
            {
              messages,
              context: {
                ...context,
                run: { ...runRef.current, plan: planStatus(runRef.current.plan, contextRef.current().activeProject.ast) },
                selection,
                selectionNodes: describeNodes(selection),
                ...(shot ? { screenshot: shot } : {}),
                // Built fresh each step: after a write the tree the model should see is the new one.
                // Over the budget, buildContext sends the outline and says so instead of the whole tree.
                ...(() => {
                  const built = buildContext({ ...contextRef.current(), plan: runRef.current.plan }, `${window.innerWidth}x${window.innerHeight}`);
                  return { tree: built.text, treeMode: built.mode, treeTokens: built.tokens };
                })(),
              },
              tools: [...READ_TOOLS, ...WRITE_TOOLS, REPORT_TOOL],
              signal,
            },
            emit,
          ),
        onStreamEvent: onEvent,
        lastEventAt: () => lastEventRef.current,
        touch: () => {
          lastEventRef.current = Date.now();
        },
        onRetryWait: (seconds) => patchTurn(reply.id, (t) => ({ ...t, retryIn: seconds, ...(seconds ? { error: undefined } : {}) })),
        execute: (call) => {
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
            return { ok: true, result: { reported: true }, revision: 0 };
          }
          // A write goes through the editor's commit, so it is one undo step and the tree the next
          // call reads is the tree the last one wrote. It runs here, after the stream succeeded,
          // never inside the stream callback.
          const ctx = { ...contextRef.current(), runProjectId: runRef.current.projectId, plan: runRef.current.plan };
          const isWrite = WRITE_TOOLS.some((t) => t.name === call.name);
          const done = isWrite ? runWrite(call.name, args, ctx) : runRead(call.name, args, ctx);
          if (done.ok) {
            const r = (done.result ?? {}) as Record<string, unknown>;
            // The block the write landed on is lit as soon as it is in the document, not when the
            // whole turn finishes: the person sees where the agent is working while it works.
            if (isWrite) lightUp(call.name, args, r);
            if (call.name === "create_project") {
              if (typeof r.project === "string") runRef.current.projectId = r.project;
              if (typeof r.name === "string") runRef.current.projectName = r.name;
            } else if (call.name === "create_page" && typeof args.name === "string") {
              runRef.current.pages.push(args.name);
            } else if (call.name === "plan_pages" && Array.isArray(r.pages)) {
              // The plan is made once, by the call that created the screens, and is the only place
              // screen names come from after it.
              runRef.current.plan = startPlan(r.pages);
              runRef.current.pages = [...(r.pages as string[])];
            } else if (call.name === "add_section") {
              runRef.current.sections.push(String(args.preset ?? "section"));
            }
          }
          // What a page carries is read from the document after the call, never from what the model
          // said about it, and a page that has used its share of the budget gives way to the next.
          if (runRef.current.plan) {
            const now = toolContext().activeProject.ast;
            runRef.current.plan = call.name === "plan_pages" ? syncPlan(runRef.current.plan, now) : afterStep(runRef.current.plan, now);
          }
          return done;
        },
        onCallSettled: (call, result) => {
          if (result.ok) log.push({ type: "tool.result", callId: call.id, result: result.result });
          else log.push({ type: "tool.failed", callId: call.id, error: result.error });
          patchTool(reply.id, call.id, (c) => ({
            ...c,
            state: result.ok ? "done" : "error",
            result: result.ok ? result.result : undefined,
            error: result.ok ? undefined : result.error,
          }));
        },
        ...(maxSteps ? { maxSteps } : {}),
      });

      /**
       * A planned run is a sequence of passes: the loop is in lib/agent/run so the rule that an
       * empty page cannot end a run is tested without a browser.
       */
      const planned = await runWithPlan({
        plan: () => runRef.current.plan,
        setPlan: (next) => {
          runRef.current.plan = next;
        },
        tree: () => toolContext().activeProject.ast,
        screens: () => screens(toolContext().activeProject.ast),
        wire,
        turn: (maxSteps) => pass(maxSteps),
      });
      outcome = planned.outcome;
    } finally {
      abortRef.current = null;
      liveTurnRef.current = null;
      // The record says how the turn really ended: finished, stopped, failed for good, or out of steps.
      if (outcome.end === "cancelled") log.cancel();
      else if (outcome.end === "failed") log.fail(outcome.error ?? "The turn did not finish.");
      else if (outcome.end === "ceiling") log.stopAtCeiling(outcome.stepsRun);
      else log.complete();
      // A stop reports what landed and what was still in flight, counted from the run's own events.
      const settled = log.events.filter((e) => e.type === "tool.result" || e.type === "tool.failed").length;
      const started = log.events.filter((e) => e.type === "tool.started").length;
      patchTurn(reply.id, (t) => ({
        ...t,
        streaming: false,
        // A stop is not a failure: what arrived stays, marked as stopped, with no error under it.
        ...(outcome.end === "cancelled" ? { stopped: true, error: undefined } : {}),
        ...(outcome.end === "failed" ? { error: outcome.error ?? t.error ?? "The turn did not finish." } : {}),
        // Hitting the ceiling is not a finish, so the turn says so instead of going quiet.
        ...(outcome.end === "ceiling"
          ? { text: `${t.text ? `${t.text}\n\n` : ""}I stopped after ${outcome.stepsRun} steps with work still in progress. Say continue and I will carry on from where I stopped.` }
          : {}),
        retryIn: undefined,
        events: log.events,
        applied: log.changes,
        pending: Math.max(0, started - settled),
      }));
      setBusy(false);
    }
  }

  // A pane that closes mid-run leaves nothing behind: the frame and the badge timer are dropped.
  useEffect(() => () => {
    if (textFrame.current) cancelAnimationFrame(textFrame.current);
    window.clearTimeout(activityTimer.current);
  }, []);

  // A run that goes quiet must say so: the pane marks the turn stalled, and the step retries itself.
  useEffect(() => {
    const id = setInterval(() => {
      const turnId = liveTurnRef.current;
      if (!turnId) return;
      const quiet = Date.now() - lastEventRef.current > 20000;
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
        {canSee() && (
          <button
            type="button"
            data-testid="chat-vision"
            aria-pressed={eyes}
            title={eyes ? "The agent sees a picture of the window each turn, about 40 KB of image per turn. Click to stop." : "The agent is working blind: it reads the tree, not the page. Click to let it see a picture of the window each turn."}
            onClick={() => { const next = !eyes; setEyes(next); setVision(next); }}
            className={`flex h-[24px] flex-none items-center rounded-[var(--radius-sm)] px-1.5 text-[length:var(--text-xs)] ${eyes ? "text-[color:var(--success)]" : "text-[color:var(--fg-3)]"} hover:bg-[var(--bg-4)]`}
          >
            {eyes ? "Eyes on - ~40 KB/turn" : "Eyes off"}
          </button>
        )}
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
            Paste a key from Google AI Studio (starts with AIza) or from Agnes AI (starts with sk-), or point the chat at any OpenAI-compatible endpoint. The key is kept on the server for this session, never in this browser, and no message ever carries it.
          </p>
          <button
            type="button"
            data-testid="chat-custom-toggle"
            onClick={() => { setCustomOpen((v) => !v); setKeyError(null); }}
            className="mt-2 text-[length:var(--text-xs)] underline decoration-[color:var(--line-2)] underline-offset-2 text-[color:var(--fg-3)] hover:text-[color:var(--fg-1)]"
          >
            {customOpen ? "Use a key from Gemini or Agnes instead" : "Connect Ollama, LM Studio or another endpoint"}
          </button>
          {customOpen && (
            <div className="mt-2 space-y-1.5" data-testid="chat-custom">
              <input
                aria-label="Endpoint base URL"
                data-testid="chat-base-url"
                value={baseDraft}
                onChange={(e) => { setBaseDraft(e.target.value); setKeyError(null); }}
                onFocus={(e) => e.currentTarget.select()}
                placeholder="http://localhost:11434/v1"
                autoComplete="off"
                spellCheck={false}
                className="h-[28px] w-full rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-1)] px-2 font-mono text-[length:var(--text-xs)] text-[color:var(--fg-1)] outline-none focus:border-[color:var(--line-2)]"
              />
              <input
                aria-label="Model name"
                data-testid="chat-model-name"
                value={modelDraft}
                onChange={(e) => { setModelDraft(e.target.value); setKeyError(null); }}
                placeholder="llama3.1, qwen2.5-coder, gpt-4o-mini…"
                autoComplete="off"
                spellCheck={false}
                className="h-[28px] w-full rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-1)] px-2 font-mono text-[length:var(--text-xs)] text-[color:var(--fg-1)] outline-none focus:border-[color:var(--line-2)]"
              />
              <p className="text-[length:var(--text-xs)] leading-[1.45] text-[color:var(--fg-3)]">The key is optional: leave it empty for a model on this machine.</p>
            </div>
          )}
          <div className="mt-2 flex gap-1.5">
            <input
              type="password"
              aria-label="Model API key"
              data-testid="chat-key"
              value={keyDraft}
              onChange={(e) => { setKeyDraft(e.target.value); setKeyError(null); }}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => { if (e.key === "Enter") void connect(); }}
              placeholder="AIza… or sk-…"
              autoComplete="off"
              spellCheck={false}
              className="h-[28px] min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[color:var(--bg-4)] bg-[var(--bg-1)] px-2 font-mono text-[length:var(--text-xs)] text-[color:var(--fg-1)] outline-none focus:border-[color:var(--line-2)]"
            />
            <button
              type="button"
              data-testid="chat-key-save"
              disabled={keyBusy || (!keyDraft.trim() && !customOpen) || (customOpen && !modelDraft.trim())}
              onClick={() => void connect()}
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
