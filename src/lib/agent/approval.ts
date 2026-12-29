/**
 * One approval at a time, between the code that is about to do something destructive and the card that
 * asks about it.
 *
 * The turn loop runs in lib/agent/session, the card is drawn by the editor shell, and neither owns the
 * other. So the request goes through here: the loop asks and waits, the shell shows the card, and the
 * person's answer settles the wait. A denial is an answer, not a silence - the call comes back refused
 * with the reason the card showed.
 */

import type { AgentActionTier } from "./ghostCursorState";
import type { PermissionDecision } from "./permissionPolicy";

export type ApprovalRequest = {
  id: string;
  toolName: string;
  decision: PermissionDecision;
  summary?: string;
};

type Settle = (approved: boolean) => void;

let current: ApprovalRequest | null = null;
const waiting = new Map<string, Settle>();
const listeners = new Set<(request: ApprovalRequest | null) => void>();
let counter = 0;

function announce(): void {
  for (const listener of listeners) listener(current);
}

/** Ask the person, and wait for the answer. Resolves false when the turn is stopped instead. */
export function requestApproval(input: { toolName: string; decision: PermissionDecision; summary?: string }): Promise<boolean> {
  counter += 1;
  const request: ApprovalRequest = { id: `approval_${counter}`, ...input };
  current = request;
  announce();
  return new Promise<boolean>((resolve) => {
    waiting.set(request.id, resolve);
  });
}

/** The person's answer. Nothing happens for an id that is no longer waiting. */
export function settleApproval(id: string, approved: boolean): void {
  const settle = waiting.get(id);
  if (!settle) return;
  waiting.delete(id);
  if (current?.id === id) {
    current = null;
    announce();
  }
  settle(approved);
}

/** The request on screen, if any. */
export function currentApproval(): ApprovalRequest | null {
  return current;
}

/** Watch the request on screen. Returns the unsubscribe, for a React effect. */
export function subscribeApproval(listener: (request: ApprovalRequest | null) => void): () => void {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * A stop ends every wait: a turn that is cancelled while a card is up must not leave the loop hanging
 * on an answer nobody is going to give.
 */
export function cancelApprovals(): void {
  for (const [id, settle] of waiting) {
    waiting.delete(id);
    settle(false);
  }
  if (current) {
    current = null;
    announce();
  }
}

/** The tier a write tool runs at. Deletes are the ones that ask; everything else keeps today's flow. */
export function toolTier(name: string): AgentActionTier {
  if (name === "delete_elements" || name === "delete_page") return "destructive";
  return "risky";
}
