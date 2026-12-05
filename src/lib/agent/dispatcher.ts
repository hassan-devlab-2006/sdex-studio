/**
 * The run as an event stream. The pane's loop emits these as it works; the assistant-ui adapter
 * turns them into one message whose parts are text and tool calls, in the order they happened.
 *
 * Execution stays in the loop. This module only describes the run, so the same events can drive
 * both the live cards and any other renderer without the tool dispatcher moving.
 */

import type { ThreadMessageLike } from "@assistant-ui/react";

export type RunEvent =
  | { type: "run.started"; runId: string }
  | { type: "assistant.text.delta"; delta: string }
  | { type: "tool.started"; callId: string; name: string }
  | { type: "tool.arguments"; callId: string; input: unknown }
  | { type: "tool.result"; callId: string; result: unknown }
  | { type: "tool.failed"; callId: string; error: string }
  | { type: "run.completed" }
  | { type: "run.cancelled" }
  | { type: "run.failed"; error: string }
  | { type: "run.ceiling"; steps: number };

type Part = Exclude<ThreadMessageLike["content"], string>[number];
type Status = NonNullable<ThreadMessageLike["status"]>;

/** The parts as they are built up, before they are handed over as read-only message content. */
type Draft = { type: "text"; text: string } | { type: "tool-call"; toolCallId: string; toolName: string; args?: Record<string, unknown>; result?: unknown; isError?: boolean };

/** Fold the events of one run into message parts, keeping text and tool calls in order. */
export function toParts(events: readonly RunEvent[]): Part[] {
  const parts: Draft[] = [];
  let openText: Draft & { type: "text" } | null = null;

  const findTool = (callId: string) => parts.find((p): p is Extract<Draft, { type: "tool-call" }> => p.type === "tool-call" && p.toolCallId === callId);

  for (const event of events) {
    switch (event.type) {
      case "assistant.text.delta": {
        if (!openText) {
          openText = { type: "text", text: "" };
          parts.push(openText);
        }
        openText.text += event.delta;
        break;
      }
      case "tool.started": {
        // A tool call ends the text above it, so the message reads in the order it happened.
        openText = null;
        parts.push({ type: "tool-call", toolCallId: event.callId, toolName: event.name, args: {} });
        break;
      }
      case "tool.arguments": {
        const tool = findTool(event.callId);
        if (tool) {
          const input = event.input;
          tool.args = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
        }
        break;
      }
      case "tool.result": {
        const tool = findTool(event.callId);
        if (tool) {
          tool.result = event.result;
          tool.isError = false;
        }
        break;
      }
      case "tool.failed": {
        const tool = findTool(event.callId);
        if (tool) {
          tool.result = { error: event.error };
          tool.isError = true;
        }
        break;
      }
      default:
        break;
    }
  }
  return parts as unknown as Part[];
}

/**
 * One assistant message for a whole run. A cancelled run is marked incomplete rather than failed:
 * what it finished stays readable and nothing is reported as done that was not.
 */
export function toThreadMessage(events: readonly RunEvent[], id: string): ThreadMessageLike {
  const last = events[events.length - 1];
  const started = events.find((e): e is Extract<RunEvent, { type: "run.started" }> => e.type === "run.started");
  const status: Status = !last
    ? { type: "running" }
    : last.type === "run.cancelled"
      ? { type: "incomplete", reason: "cancelled" }
      : last.type === "run.completed"
        ? { type: "complete", reason: "stop" }
        : last.type === "run.failed"
          ? { type: "incomplete", reason: "error", error: last.error }
          : last.type === "run.ceiling"
            ? { type: "incomplete", reason: "length" }
            : { type: "running" };
  return {
    id,
    role: "assistant",
    content: toParts(events),
    status,
    ...(started ? { metadata: { runId: started.runId } } : {}),
  };
}

/**
 * Whether a tool's result reports success. A tool.failed event never does, and a tool.result whose
 * body says it did not work (ok false, or an error) is not a write that landed either.
 */
function reportsSuccess(result: unknown): boolean {
  if (result && typeof result === "object") {
    const body = result as { ok?: unknown; error?: unknown };
    if (body.ok === false) return false;
    if (typeof body.error === "string" && body.error) return false;
  }
  return true;
}

/** A run in progress: collects the events, counts what it changed, and knows how it ended. */
export class RunLog {
  readonly runId: string;
  readonly events: RunEvent[] = [];
  private listeners = new Set<(event: RunEvent) => void>();
  private writeNames: Set<string>;
  private writeCalls = new Set<string>();
  private applied = new Set<string>();
  private ended = false;

  constructor(runId: string, writeNames: Set<string> = new Set()) {
    this.runId = runId;
    this.writeNames = writeNames;
    this.push({ type: "run.started", runId });
  }

  on(listener: (event: RunEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  push(event: RunEvent): void {
    if (event.type === "tool.started" && this.writeNames.has(event.name)) this.writeCalls.add(event.callId);
    if (event.type === "tool.result" && this.writeCalls.has(event.callId) && reportsSuccess(event.result)) this.applied.add(event.callId);
    this.events.push(event);
    for (const listener of this.listeners) listener(event);
  }

  /** Writes whose result reported success. A stop reports this number; a failed write is never in it. */
  get changes(): number {
    return this.applied.size;
  }

  get cancelled(): boolean {
    return this.events.some((e) => e.type === "run.cancelled");
  }

  complete(): void {
    if (this.ended) return;
    this.ended = true;
    this.push({ type: "run.completed" });
  }

  /** A run ends once: a late stop after completion changes nothing it already reported. */
  cancel(): void {
    if (this.ended) return;
    this.ended = true;
    this.push({ type: "run.cancelled" });
  }

  /** The run could not continue: a step failed for good, so the run is not recorded as completed. */
  fail(error: string): void {
    if (this.ended) return;
    this.ended = true;
    this.push({ type: "run.failed", error });
  }

  /** The step ceiling was reached with the model still asking for tools: unfinished, not complete. */
  stopAtCeiling(steps: number): void {
    if (this.ended) return;
    this.ended = true;
    this.push({ type: "run.ceiling", steps });
  }
}
