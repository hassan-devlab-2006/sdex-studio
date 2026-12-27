/**
 * Three-tier permission & approval policy engine for agent and MCP actions.
 *
 * - `safe`: read-only or reversible canvas actions (auto-allowed).
 * - `risky`: multi-node refactors, external fetches, or cross-project style merges.
 * - `destructive`: deletions, overwrites, or external deploys (always prompt by default).
 */

import type { AgentActionTier } from "./ghostCursorState";

export type PermissionOutcome = "allow" | "prompt" | "deny";

export interface PermissionDecision {
  readonly outcome: PermissionOutcome;
  readonly tier: AgentActionTier;
  readonly reason: string;
}

export interface PermissionPolicyState {
  /** Tools explicitly auto-approved by the user for the current session only. */
  readonly sessionAllowedTools: ReadonlySet<string>;
  /** Tools explicitly blocked by the user. */
  readonly deniedTools: ReadonlySet<string>;
  /** When true, risky actions auto-run without prompting (destructive still prompts). */
  readonly trustRiskyInSession: boolean;
}

/** Tracks explicit one-shot approvals and consumes each grant on its next check. */
export class OneTimeApprovalGate {
  private readonly approvedTools = new Set<string>();

  approve(toolName: string): void {
    if (!toolName.trim()) throw new Error("Tool name must not be empty.");
    this.approvedTools.add(toolName);
  }

  consume(toolName: string): boolean {
    const approved = this.approvedTools.delete(toolName);
    return approved;
  }

  clear(): void {
    this.approvedTools.clear();
  }
}

export function createPermissionPolicyState(
  overrides: Partial<{
    sessionAllowedTools: Iterable<string>;
    deniedTools: Iterable<string>;
    trustRiskyInSession: boolean;
  }> = {},
): PermissionPolicyState {
  return {
    sessionAllowedTools: new Set(overrides.sessionAllowedTools ?? []),
    deniedTools: new Set(overrides.deniedTools ?? []),
    trustRiskyInSession: overrides.trustRiskyInSession ?? false,
  };
}

export function evaluateToolPermission(
  policy: PermissionPolicyState,
  toolName: string,
  tier: AgentActionTier,
): PermissionDecision {
  if (policy.deniedTools.has(toolName)) {
    return {
      outcome: "deny",
      tier,
      reason: `Tool "${toolName}" is blocked by user policy.`,
    };
  }

  if (tier === "safe") {
    return {
      outcome: "allow",
      tier,
      reason: "Safe reversible action.",
    };
  }

  if (tier === "destructive") {
    return {
      outcome: "prompt",
      tier,
      reason: `Destructive action "${toolName}" requires explicit confirmation.`,
    };
  }

  // Risky tier
  if (policy.trustRiskyInSession || policy.sessionAllowedTools.has(toolName)) {
    return {
      outcome: "allow",
      tier,
      reason: `Allowed for this session ("${toolName}").`,
    };
  }

  return {
    outcome: "prompt",
    tier,
    reason: `Risky action "${toolName}" needs user approval before executing.`,
  };
}

/** Applies a one-shot approval only when normal policy would otherwise prompt. */
export function evaluateToolPermissionWithOneTimeApproval(
  policy: PermissionPolicyState,
  oneTimeGate: OneTimeApprovalGate,
  toolName: string,
  tier: AgentActionTier,
): PermissionDecision {
  const decision = evaluateToolPermission(policy, toolName, tier);
  const approvedOnce = oneTimeGate.consume(toolName);
  if (decision.outcome === "prompt" && approvedOnce) {
    return {
      outcome: "allow",
      tier,
      reason: `Allowed once by user confirmation ("${toolName}").`,
    };
  }
  return decision;
}

export function allowToolForSession(
  policy: PermissionPolicyState,
  toolName: string,
): PermissionPolicyState {
  const next = new Set(policy.sessionAllowedTools);
  next.add(toolName);
  return { ...policy, sessionAllowedTools: next };
}

export function denyTool(
  policy: PermissionPolicyState,
  toolName: string,
): PermissionPolicyState {
  const nextDenied = new Set(policy.deniedTools);
  nextDenied.add(toolName);
  const nextAllowed = new Set(policy.sessionAllowedTools);
  nextAllowed.delete(toolName);
  return {
    ...policy,
    deniedTools: nextDenied,
    sessionAllowedTools: nextAllowed,
  };
}
