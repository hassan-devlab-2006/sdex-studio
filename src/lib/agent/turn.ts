/**
 * One turn of the agent, as a loop that does not need React: ask, collect the tool calls the model
 * made, and only once the stream has succeeded run them against the editor, then ask again with
 * their answers, until the model stops asking.
 *
 * Nothing is executed while a stream is still open. A step that fails halfway therefore leaves the
 * canvas exactly as it was, and the retry starts from a clean list of calls. Stream success and
 * tool success are separate: a stream can finish and every tool in it can still fail.
 */

import type { StreamEvent, WireMessage } from "./provider";
import type { ToolResult } from "./tools";

export type TurnCall = { id: string; name: string; input: unknown };

/** How a turn ended. Only "completed" means the model stopped asking for tools by itself. */
export type TurnEnd = "completed" | "cancelled" | "failed" | "ceiling";

export type TurnOutcome = {
  end: TurnEnd;
  stepsRun: number;
  /** Calls that were run and came back failed, so a completed stream is never read as all-good. */
  toolFailures: number;
  /** Set when end is "failed". */
  error?: string;
};

/** What a call answers when its attempt was thrown away before anything ran. */
export const INTERRUPTED = "The step was interrupted before it finished, so this call was not run.";
export const CANCELLED = "The person stopped the turn before this call ran.";
export const DUPLICATE = "An identical call was already made in this step, so this one was not run again.";

export type TurnDeps = {
  signal: AbortSignal;
  wire: WireMessage[];
  /** Ask the model. The attempt signal also fires when the turn is stopped. */
  stream(wire: WireMessage[], attemptSignal: AbortSignal, onEvent: (event: StreamEvent) => void): Promise<void>;
  /** Every stream event as it arrives: the pane and the run log follow it live. */
  onStreamEvent(event: StreamEvent): void;
  /**
   * Run one call against the live editor, with whatever the pane keeps about it. It may wait: a call
   * that needs the person's approval waits for the card, and the loop holds until it is answered.
   */
  execute(call: TurnCall): ToolResult | Promise<ToolResult>;
  /** The call's final state, for the card and the run log. Called exactly once per call. */
  onCallSettled(call: TurnCall, outcome: { ok: true; result: unknown } | { ok: false; error: string }): void;
  /** Seconds until the next attempt, or undefined once the wait is over. */
  onRetryWait(seconds: number | undefined): void;
  /** When the stream last produced anything, in ms; a stream quiet for too long is abandoned. */
  lastEventAt(): number;
  touch(): void;
  maxSteps?: number;
  maxAttempts?: number;
  idleMs?: number;
  /** The backoff for a retry, in ms. */
  backoffMs?(attempt: number): number;
  /** Waits that end early when the signal fires. */
  sleep?(ms: number, signal: AbortSignal): Promise<void>;
};

const TRANSIENT = /\b(429|503|rate limit|too many requests|no_available_workers|service unavailable|overloaded)\b/i;

/** A wait that a stop can cut short: it settles at once when the signal fires. */
export function sleepUnlessStopped(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener("abort", done, { once: true });
  });
}

/** Same arguments in any key order are the same call. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${stable(o[k])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function cap(payload: string): string {
  // A tool answer is cut rather than dropped: a huge outline is still usable in part, and the model
  // can ask again for the piece it needs.
  return payload.length > 6000 ? `${payload.slice(0, 6000)}… (cut at 6000 characters; ask for a smaller piece)` : payload;
}

export async function runTurn(deps: TurnDeps): Promise<TurnOutcome> {
  const { signal, wire } = deps;
  const maxSteps = deps.maxSteps ?? 10;
  const maxAttempts = deps.maxAttempts ?? 5;
  const idleMs = deps.idleMs ?? 75000;
  const backoff = deps.backoffMs ?? ((attempt: number) => Math.min(30000, 2000 * 2 ** attempt));
  const sleep = deps.sleep ?? sleepUnlessStopped;

  let stepsRun = 0;
  let cutOff = false;
  let toolFailures = 0;

  /** Every call has an answer: a call whose attempt was discarded or cancelled says so. */
  const settleFailed = (call: TurnCall, error: string) => deps.onCallSettled(call, { ok: false, error });

  /** Ask for one step, retrying a transient failure. Returns the calls of the attempt that succeeded. */
  async function askStep(): Promise<TurnCall[]> {
    for (let attempt = 0; ; attempt++) {
      // The calls belong to this attempt alone: a failed attempt's calls cannot reach the next one.
      const calls: TurnCall[] = [];
      const seen = { error: null as string | null };
      const attemptCtl = new AbortController();
      const onStop = () => attemptCtl.abort();
      if (signal.aborted) attemptCtl.abort();
      else signal.addEventListener("abort", onStop, { once: true });
      const stopOnIdle = setInterval(() => {
        if (Date.now() - deps.lastEventAt() > idleMs) attemptCtl.abort();
      }, 5000);
      try {
        await deps.stream(wire, attemptCtl.signal, (event) => {
          if (event.type === "tool-start") calls.push({ id: event.call.id, name: event.call.name, input: event.call.input });
          if (event.type === "error") seen.error = event.message;
          deps.onStreamEvent(event);
        });
        // The route reports a provider refusal as an error event, so a retryable one is thrown
        // here to reach the backoff below instead of ending the turn.
        if (seen.error) throw new Error(seen.error);
        return calls;
      } catch (error) {
        // Whatever this attempt collected never ran. The cards it opened are closed, not left spinning.
        for (const call of calls) settleFailed(call, INTERRUPTED);
        const message = error instanceof Error ? error.message : String(error);
        const wentQuiet = !signal.aborted && /abort/i.test(message);
        const transient = wentQuiet || TRANSIENT.test(message);
        if (!transient || attempt >= maxAttempts - 1 || signal.aborted) throw error;
        if (wentQuiet) deps.touch();
        const wait = backoff(attempt);
        deps.onRetryWait(Math.ceil(wait / 1000));
        await sleep(wait, signal);
        deps.onRetryWait(undefined);
        if (signal.aborted) throw error;
      } finally {
        // Every exit clears it: a success used to leave one interval running per step.
        clearInterval(stopOnIdle);
        signal.removeEventListener("abort", onStop);
      }
    }
  }

  try {
    for (let step = 0; step < maxSteps; step++) {
      stepsRun = step + 1;
      cutOff = false;
      if (signal.aborted) break;
      const calls = await askStep();
      if (!calls.length) break;

      // The stream succeeded. From here the calls are run, in order, one answer each.
      wire.push({
        role: "assistant",
        text: "",
        toolCalls: calls.map((c) => ({ id: c.id, name: c.name, arguments: JSON.stringify(c.input ?? {}) })),
      });
      const made = new Set<string>();
      for (const call of calls) {
        let answer: string;
        if (signal.aborted) {
          settleFailed(call, CANCELLED);
          answer = JSON.stringify({ error: CANCELLED });
        } else {
          const key = `${call.name}\u0000${stable(call.input ?? {})}`;
          if (made.has(key)) {
            settleFailed(call, DUPLICATE);
            answer = JSON.stringify({ error: DUPLICATE });
          } else {
            made.add(key);
            const outcome = await deps.execute(call);
            if (outcome.ok) deps.onCallSettled(call, { ok: true, result: outcome.result });
            else {
              toolFailures++;
              settleFailed(call, outcome.error);
            }
            answer = JSON.stringify(outcome.ok ? outcome.result : { error: outcome.error });
          }
        }
        wire.push({ role: "tool", toolCallId: call.id, text: cap(answer) });
      }
      if (signal.aborted) break;
      // Still asking for tools at the end of a step means there is more to do than the steps allow.
      cutOff = true;
    }
  } catch (error) {
    if (signal.aborted) return { end: "cancelled", stepsRun, toolFailures };
    return { end: "failed", stepsRun, toolFailures, error: error instanceof Error ? error.message : "The turn did not finish." };
  }
  if (signal.aborted) return { end: "cancelled", stepsRun, toolFailures };
  if (cutOff) return { end: "ceiling", stepsRun, toolFailures };
  return { end: "completed", stepsRun, toolFailures };
}
