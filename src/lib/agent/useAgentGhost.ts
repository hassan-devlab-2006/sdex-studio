"use client";

import { useCallback, useRef, useState } from "react";
import {
  createGhostCursorState,
  emitGhostCursorEvent,
  resetGhostCursor,
  type AgentActionTier,
  type GhostCursorPhase,
  type GhostCursorState,
  type GhostCursorTarget,
} from "./ghostCursorState";
import {
  allowToolForSession,
  createPermissionPolicyState,
  denyTool,
  evaluateToolPermissionWithOneTimeApproval,
  OneTimeApprovalGate,
  type PermissionDecision,
  type PermissionPolicyState,
} from "./permissionPolicy";
import { AgentRunBudget, type RunBudgetLimits } from "./runBudget";

export interface PendingApproval {
  readonly toolName: string;
  readonly decision: PermissionDecision;
  readonly summary?: string;
}

/**
 * React hook orchestrating live in-app Ghost Cursor feedback, run budget
 * pause/resume/stop controls, and 3-tier permission prompts.
 */
export function useAgentGhost(options?: {
  budgetLimits?: Partial<RunBudgetLimits>;
  maxTrail?: number;
}) {
  const budgetRef = useRef<AgentRunBudget>(new AgentRunBudget(options?.budgetLimits));
  const oneTimeApprovalGate = useRef(new OneTimeApprovalGate());
  const [cursor, setCursor] = useState<GhostCursorState>(() =>
    createGhostCursorState(options?.maxTrail ?? 40),
  );
  const [policy, setPolicy] = useState<PermissionPolicyState>(() =>
    createPermissionPolicyState(),
  );
  const [pendingApproval, setPendingApproval] = useState<PendingApproval | null>(null);
  const [statusTick, setStatusTick] = useState(0);

  const emitStep = useCallback(
    (event: {
      toolName: string;
      label: string;
      phase: GhostCursorPhase;
      tier?: AgentActionTier;
      target: GhostCursorTarget;
    }) => {
      setCursor((prev) => emitGhostCursorEvent(prev, event));
    },
    [],
  );

  const clearCursor = useCallback(() => {
    setCursor((prev) => resetGhostCursor(prev));
  }, []);

  const startNewRun = useCallback((limits?: Partial<RunBudgetLimits>) => {
    budgetRef.current = new AgentRunBudget(limits ?? options?.budgetLimits);
    oneTimeApprovalGate.current.clear();
    setPendingApproval(null);
    setStatusTick((n) => n + 1);
  }, [options?.budgetLimits]);

  const pause = useCallback((reason?: string) => {
    budgetRef.current.pause(reason);
    setStatusTick((n) => n + 1);
  }, []);

  const resume = useCallback(() => {
    budgetRef.current.resume();
    setStatusTick((n) => n + 1);
  }, []);

  const stop = useCallback((reason = "Stopped by user.") => {
    budgetRef.current.cancel(reason);
    oneTimeApprovalGate.current.clear();
    setPendingApproval(null);
    setCursor((prev) => resetGhostCursor(prev));
    setStatusTick((n) => n + 1);
  }, []);

  const checkPermission = useCallback(
    (toolName: string, tier: AgentActionTier, summary?: string): PermissionDecision => {
      const decision = evaluateToolPermissionWithOneTimeApproval(
        policy,
        oneTimeApprovalGate.current,
        toolName,
        tier,
      );
      if (decision.outcome === "prompt") {
        setPendingApproval({ toolName, decision, summary });
      }
      return decision;
    },
    [policy],
  );

  const approveOnce = useCallback(() => {
    if (pendingApproval) {
      oneTimeApprovalGate.current.approve(pendingApproval.toolName);
    }
    setPendingApproval(null);
  }, [pendingApproval]);

  const approveForSession = useCallback((toolName: string) => {
    setPolicy((prev) => allowToolForSession(prev, toolName));
    setPendingApproval(null);
  }, []);

  const denyPending = useCallback((toolName: string) => {
    setPolicy((prev) => denyTool(prev, toolName));
    setPendingApproval(null);
  }, []);

  return {
    cursor,
    policy,
    pendingApproval,
    budget: budgetRef.current,
    budgetSnapshot: budgetRef.current.snapshot(),
    statusTick,
    emitStep,
    clearCursor,
    startNewRun,
    pause,
    resume,
    stop,
    checkPermission,
    approveOnce,
    approveForSession,
    denyPending,
  };
}
