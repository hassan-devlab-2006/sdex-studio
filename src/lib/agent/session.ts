/**
 * One turn of the chat, outside the component.
 *
 * The pane draws; this runs. Everything a turn needs from the editor arrives in `deps` - the turn it
 * is writing into, the tool context, the picture, the way a block is lit up - so the loop can be
 * driven without React, and the component keeps the part it is good at: the shape of the conversation.
 */

import { buildContext, READ_TOOLS, runRead, screens, type ToolContext } from "@/lib/agent/tools";
import { afterStep, planStatus, startPlan, syncPlan, type PlanRun } from "@/lib/agent/plan";
import { runWithPlan } from "@/lib/agent/run";
import { RunLog } from "@/lib/agent/dispatcher";
import { runTurn, type TurnOutcome } from "@/lib/agent/turn";
import { REPORT_TOOL, type AgentNote } from "@/lib/agent/reports";
import { WRITE_TOOLS, runWrite } from "@/lib/agent/writeTools";
import { requestApproval, toolTier } from "@/lib/agent/approval";
import { createPermissionPolicyState, evaluateToolPermission } from "@/lib/agent/permissionPolicy";
import {
  NO_PROVIDER_LINE,
  type ChatTurn,
  type ModelProvider,
  type StreamEvent,
  type ToolCall,
  type WireMessage,
} from "@/lib/agent/provider";

const uid = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** What this run has made. Told to the model every step instead of asking it to remember ids. */
export type RunState = { projectId?: string; projectName?: string; pages: string[]; sections: string[]; plan?: PlanRun };

export type ChatTurnDeps = {
  /** The message the person sent. */
  text: string;
  /** The conversation so far, before this message. */
  turns: ChatTurn[];
  setTurns: (turns: ChatTurn[]) => void;
  patchTurn: (id: string, patch: (turn: ChatTurn) => ChatTurn) => void;
  patchTool: (turnId: string, callId: string, patch: (call: ToolCall) => ToolCall) => void;
  /** Streamed text is buffered per frame by the pane; these two fill and spend that buffer. */
  queueText: (id: string, delta: string) => void;
  flushText: () => void;
  run: { current: RunState };
  /** The connected model, or null when nothing is connected. */
  provider: ModelProvider | null;
  /** Whether a picture rides on the turn. */
  eyes: boolean;
  captureWindow: () => Promise<string | null>;
  context: { projectId: string; projectName: string; page: string };
  selection: string[];
  describeNodes: (ids: string[]) => { id: string; type: string; name: string; path: string; text?: string }[];
  /** The workspace the tools read and write, read fresh at every step. */
  contextRef: { current: () => ToolContext };
  toolContext: () => ToolContext;
  lightUp: (name: string, args: Record<string, unknown>, result: Record<string, unknown>) => void;
  postReport: (note: AgentNote) => Promise<unknown> | unknown;
  maxSteps?: number;
  abortRef: { current: AbortController | null };
  liveTurnRef: { current: string | null };
  lastEventRef: { current: number };
  setBusy: (busy: boolean) => void;
};

/**
 * Ask, run the tools the model asks for, ask again with their answers, until it stops asking. Each
 * tool runs against the live editor, and a stop between two steps leaves everything already applied
 * in place.
 */
export async function runChatTurn(deps: ChatTurnDeps): Promise<void> {
  const text = deps.text;
    const mine: ChatTurn = { id: uid(), role: "user", text, at: Date.now() };
    const reply: ChatTurn = { id: uid(), role: "assistant", text: "", at: Date.now(), streaming: true, tools: [] };
    const history = [...deps.turns, mine];
    deps.setTurns([...history, reply]);
    deps.liveTurnRef.current = reply.id;
    deps.lastEventRef.current = Date.now();

    // The run records itself as events from the first moment, so a stop can say what landed.
    const log = new RunLog(reply.id, new Set(WRITE_TOOLS.map((t) => t.name)));
    // A plan belongs to the turn that made it. A new message starts a new run, and a run that has
    // no plan is held to the pages it creates, so nothing here can go stale against the document.
    deps.run.current.plan = undefined;

    const active = deps.provider;
    if (!active) {
      // Nothing to send to: the message stays, the reply explains itself and stops streaming.
      deps.patchTurn(reply.id, (t) => ({ ...t, streaming: false, error: NO_PROVIDER_LINE }));
      return;
    }

    deps.setBusy(true);
    // One picture per turn, taken before the first step: the steps of a run edit the page, and the
    // agent should be looking at what the person asked about, not at its own half-finished work.
    const shot = deps.eyes ? await deps.captureWindow() : null;
    const onEvent = (event: StreamEvent) => {
      deps.lastEventRef.current = Date.now();
      if (event.type === "text") {
        log.push({ type: "assistant.text.delta", delta: event.delta });
        deps.queueText(reply.id, event.delta);
      }
      else if (event.type === "tool-start") {
        // Whatever the model said before it made the call belongs above the card, so it lands first.
        deps.flushText();
        log.push({ type: "tool.started", callId: event.call.id, name: event.call.name });
        log.push({ type: "tool.arguments", callId: event.call.id, input: event.call.input });
        deps.patchTurn(reply.id, (t) => {
          const tools = t.tools ?? [];
          if (tools.some((c) => c.id === event.call.id)) return t;
          return { ...t, tools: [...tools, { id: event.call.id, name: event.call.name, input: event.call.input, state: "running" }] };
        });
      }
      else if (event.type === "tool-result") deps.patchTool(reply.id, event.id, (c) => ({ ...c, state: event.error ? "error" : "done", result: event.result, error: event.error }));
      else if (event.type === "error") {
        deps.flushText();
        deps.patchTurn(reply.id, (t) => ({ ...t, streaming: false, error: event.message }));
      }
      else if (event.type === "done") {
        deps.flushText();
        deps.patchTurn(reply.id, (t) => ({ ...t, streaming: false }));
      }
    };
    const controller = new AbortController();
    deps.abortRef.current = controller;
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
                ...deps.context,
                run: { ...deps.run.current, plan: planStatus(deps.run.current.plan, deps.contextRef.current().activeProject.ast) },
                selection: deps.selection,
                selectionNodes: deps.describeNodes(deps.selection),
                ...(shot ? { screenshot: shot } : {}),
                // Built fresh each step: after a write the tree the model should see is the new one.
                // Over the budget, buildContext sends the outline and says so instead of the whole tree.
                ...(() => {
                  const built = buildContext({ ...deps.contextRef.current(), plan: deps.run.current.plan }, `${window.innerWidth}x${window.innerHeight}`);
                  return { tree: built.text, treeMode: built.mode, treeTokens: built.tokens };
                })(),
              },
              tools: [...READ_TOOLS, ...WRITE_TOOLS, REPORT_TOOL],
              signal,
            },
            emit,
          ),
        onStreamEvent: onEvent,
        lastEventAt: () => deps.lastEventRef.current,
        touch: () => {
          deps.lastEventRef.current = Date.now();
        },
        onRetryWait: (seconds) => deps.patchTurn(reply.id, (t) => ({ ...t, retryIn: seconds, ...(seconds ? { error: undefined } : {}) })),
        execute: async (call) => {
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
            void deps.postReport(note);
            deps.patchTurn(reply.id, (t) => ({ ...t, notes: [...(t.notes ?? []), note] }));
            return { ok: true, result: { reported: true }, revision: 0 };
          }
          // A write goes through the editor's commit, so it is one undo step and the tree the next
          // call reads is the tree the last one wrote. It runs here, after the stream succeeded,
          // never inside the stream callback.
          const ctx = { ...deps.contextRef.current(), runProjectId: deps.run.current.projectId, plan: deps.run.current.plan };
          const isWrite = WRITE_TOOLS.some((t) => t.name === call.name);
          // A delete is the one thing the agent cannot take back by itself, so it asks first. The card
          // is drawn by the editor shell; this waits for the answer, and a refusal is an answer.
          if (isWrite && toolTier(call.name) === "destructive") {
            const decision = evaluateToolPermission(createPermissionPolicyState(), call.name, "destructive");
            const approved = await requestApproval({ toolName: call.name, decision, summary: `${call.name} removes blocks from this page.` });
            if (!approved) {
              return { ok: false as const, error: "The person declined this change.", revision: deps.toolContext().revision };
            }
          }
          const done = isWrite ? runWrite(call.name, args, ctx) : runRead(call.name, args, ctx);
          if (done.ok) {
            const r = (done.result ?? {}) as Record<string, unknown>;
            // The block the write landed on is lit as soon as it is in the document, not when the
            // whole turn finishes: the person sees where the agent is working while it works.
            if (isWrite) deps.lightUp(call.name, args, r);
            if (call.name === "create_project") {
              if (typeof r.project === "string") deps.run.current.projectId = r.project;
              if (typeof r.name === "string") deps.run.current.projectName = r.name;
            } else if (call.name === "create_page" && typeof args.name === "string") {
              deps.run.current.pages.push(args.name);
            } else if (call.name === "plan_pages" && Array.isArray(r.pages)) {
              // The plan is made once, by the call that created the screens, and is the only place
              // screen names come from after it.
              deps.run.current.plan = startPlan(r.pages);
              deps.run.current.pages = [...(r.pages as string[])];
            } else if (call.name === "add_section") {
              deps.run.current.sections.push(String(args.preset ?? "section"));
            }
          }
          // What a page carries is read from the document after the call, never from what the model
          // said about it, and a page that has used its share of the budget gives way to the next.
          if (deps.run.current.plan) {
            const now = deps.toolContext().activeProject.ast;
            deps.run.current.plan = call.name === "plan_pages" ? syncPlan(deps.run.current.plan, now) : afterStep(deps.run.current.plan, now);
          }
          return done;
        },
        onCallSettled: (call, result) => {
          if (result.ok) log.push({ type: "tool.result", callId: call.id, result: result.result });
          else log.push({ type: "tool.failed", callId: call.id, error: result.error });
          deps.patchTool(reply.id, call.id, (c) => ({
            ...c,
            state: result.ok ? "done" : "error",
            result: result.ok ? result.result : undefined,
            error: result.ok ? undefined : result.error,
          }));
        },
        ...(deps.maxSteps ? { maxSteps: deps.maxSteps } : {}),
      });

      /**
       * A planned run is a sequence of passes: the loop is in lib/agent/run so the rule that an
       * empty page cannot end a run is tested without a browser.
       */
      const planned = await runWithPlan({
        plan: () => deps.run.current.plan,
        setPlan: (next) => {
          deps.run.current.plan = next;
        },
        tree: () => deps.toolContext().activeProject.ast,
        screens: () => screens(deps.toolContext().activeProject.ast),
        wire,
        turn: (maxSteps) => pass(maxSteps),
      });
      outcome = planned.outcome;
    } finally {
      deps.abortRef.current = null;
      deps.liveTurnRef.current = null;
      // The record says how the turn really ended: finished, stopped, failed for good, or out of steps.
      if (outcome.end === "cancelled") log.cancel();
      else if (outcome.end === "failed") log.fail(outcome.error ?? "The turn did not finish.");
      else if (outcome.end === "ceiling") log.stopAtCeiling(outcome.stepsRun);
      else log.complete();
      // A stop reports what landed and what was still in flight, counted from the run's own events.
      const settled = log.events.filter((e) => e.type === "tool.result" || e.type === "tool.failed").length;
      const started = log.events.filter((e) => e.type === "tool.started").length;
      deps.patchTurn(reply.id, (t) => ({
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
      deps.setBusy(false);
    }
}
