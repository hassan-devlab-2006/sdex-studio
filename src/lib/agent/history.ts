/**
 * The conversation as it goes to the provider: the same turns, with the oldest tool answers stubbed.
 *
 * A run is a loop, and every step of it re-sends the whole conversation. A tool answer is the biggest
 * thing in that conversation (an outline, a page dump, a workspace listing), and the answers from the
 * first steps are the least useful by the time the model is on its fifth: the ids it needs are the
 * ones it just read. Stubbing them keeps the turn's shape (a call still has an answer, which Gemini
 * insists on) while dropping the payload that no longer earns its tokens.
 *
 * Nothing is dropped from the visible conversation: this is only what the model is sent.
 */

export type HistoryTurn =
  | { role: "user" | "assistant"; text: string; toolCalls?: { id: string; name: string; arguments: string }[] }
  | { role: "tool"; text: string; toolCallId: string };

/** How many of the newest tool answers are sent whole. One step is one call or a small batch of them. */
export const KEEP_TOOL_RESULTS = 4;

export const TRIMMED_ANSWER = '{"trimmed":"an older tool answer was cut to save tokens. Call the tool again if you need it."}';

export function trimToolHistory<T extends HistoryTurn>(turns: readonly T[], keep = KEEP_TOOL_RESULTS): T[] {
  const answers: number[] = [];
  for (let i = 0; i < turns.length; i++) if (turns[i]!.role === "tool") answers.push(i);
  if (answers.length <= keep) return [...turns];
  const whole = new Set(answers.slice(-keep));
  return turns.map((turn, i) =>
    turn.role === "tool" && !whole.has(i) ? ({ ...turn, text: TRIMMED_ANSWER } as T) : turn,
  );
}

/** Characters the history costs, after trimming: the number the per-turn budget is spent on. */
export function historyChars(turns: readonly HistoryTurn[]): number {
  return turns.reduce((n, turn) => n + turn.text.length, 0);
}
