/**
 * Tool-boundary run budget, step guardrails, and mid-run interrupt controller
 * for SDEX Studio's internal and MCP-connected agent loops.
 *
 * Enforces safety and resource limits in application code rather than relying
 * on system prompts.
 */

export type RunStatus = "running" | "paused" | "cancelled" | "completed" | "budget_exceeded";

export interface RunBudgetLimits {
  readonly maxSteps: number;
  readonly maxTokens: number;
  readonly maxDurationMs: number;
}

export interface RunBudgetSnapshot {
  readonly status: RunStatus;
  readonly stepsUsed: number;
  readonly tokensUsed: number;
  readonly elapsedMs: number;
  readonly limits: RunBudgetLimits;
  readonly stopReason?: string;
}

export interface GuardDecision {
  readonly allowed: boolean;
  readonly reason?: string;
}

export const DEFAULT_RUN_BUDGET: RunBudgetLimits = {
  maxSteps: 30,
  maxTokens: 120_000,
  maxDurationMs: 180_000,
};

export class AgentRunBudget {
  private readonly limits: RunBudgetLimits;
  private readonly startedAt: number;
  private readonly controller = new AbortController();
  private status: RunStatus = "running";
  private stepsUsed = 0;
  private tokensUsed = 0;
  private stopReason?: string;

  constructor(limits: Partial<RunBudgetLimits> = {}) {
    this.limits = {
      maxSteps: Math.max(1, limits.maxSteps ?? DEFAULT_RUN_BUDGET.maxSteps),
      maxTokens: Math.max(1, limits.maxTokens ?? DEFAULT_RUN_BUDGET.maxTokens),
      maxDurationMs: Math.max(1_000, limits.maxDurationMs ?? DEFAULT_RUN_BUDGET.maxDurationMs),
    };
    this.startedAt = Date.now();
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  /**
   * Call immediately before executing any agent tool.
   */
  checkBeforeStep(estimatedNextTokens = 0): GuardDecision {
    if (this.status === "cancelled") {
      return { allowed: false, reason: this.stopReason ?? "Run cancelled by user." };
    }
    if (this.status === "paused") {
      return { allowed: false, reason: "Run is paused waiting for user steering." };
    }
    if (this.status === "completed") {
      return { allowed: false, reason: "Run is already completed." };
    }
    if (this.status === "budget_exceeded") {
      return { allowed: false, reason: this.stopReason ?? "Run budget exceeded." };
    }

    const elapsedMs = Date.now() - this.startedAt;
    if (elapsedMs >= this.limits.maxDurationMs) {
      this.status = "budget_exceeded";
      this.stopReason = `Duration limit reached (${this.limits.maxDurationMs}ms).`;
      return { allowed: false, reason: this.stopReason };
    }
    if (this.stepsUsed >= this.limits.maxSteps) {
      this.status = "budget_exceeded";
      this.stopReason = `Step limit reached (${this.limits.maxSteps} steps).`;
      return { allowed: false, reason: this.stopReason };
    }
    if (this.tokensUsed + Math.max(0, estimatedNextTokens) > this.limits.maxTokens) {
      this.status = "budget_exceeded";
      this.stopReason = `Token budget reached (${this.limits.maxTokens} tokens).`;
      return { allowed: false, reason: this.stopReason };
    }

    return { allowed: true };
  }

  recordStep(tokensSpent = 0): void {
    this.stepsUsed += 1;
    this.tokensUsed += Math.max(0, Math.floor(tokensSpent));
  }

  pause(reason?: string): void {
    if (this.status === "running") {
      this.status = "paused";
      if (reason) this.stopReason = reason;
    }
  }

  resume(): void {
    if (this.status === "paused") {
      this.status = "running";
      this.stopReason = undefined;
    }
  }

  cancel(reason = "Cancelled by user."): void {
    if (this.status === "completed" || this.status === "cancelled") return;
    this.status = "cancelled";
    this.stopReason = reason;
    this.controller.abort(reason);
  }

  complete(): void {
    if (this.status === "running" || this.status === "paused") {
      this.status = "completed";
    }
  }

  snapshot(): RunBudgetSnapshot {
    return {
      status: this.status,
      stepsUsed: this.stepsUsed,
      tokensUsed: this.tokensUsed,
      elapsedMs: Date.now() - this.startedAt,
      limits: this.limits,
      stopReason: this.stopReason,
    };
  }
}
