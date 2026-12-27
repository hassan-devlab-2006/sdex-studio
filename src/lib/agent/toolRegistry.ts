/**
 * Unified plain typed tool registry for SDEX Studio.
 *
 * Keeps every agent tool framework-agnostic (plain typed functions + metadata)
 * so the exact same definition can power both the in-app AI SDK agent and the
 * external MCP server (`src/server/api/mcp.ts`) with consistent safety checks
 * enforced at the tool boundary.
 */

import type { AgentActionTier } from "./ghostCursorState";
import type { AgentRunBudget } from "./runBudget";

export interface ToolContext {
  readonly actor: "agent" | "mcp";
  readonly projectId: string;
  readonly budget: AgentRunBudget;
  readonly signal: AbortSignal;
}

export interface ToolExecutionResult<TOutput> {
  readonly ok: boolean;
  readonly output?: TOutput;
  readonly error?: string;
}

export interface UnifiedToolDef<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly tier: AgentActionTier;
  /** Optional input validator invoked at the boundary before execution. */
  readonly validate?: (input: unknown) => input is TInput;
  /** Estimated token footprint for budget enforcement. */
  readonly estimatedTokens?: number;
  readonly execute: (input: TInput, ctx: ToolContext) => Promise<TOutput>;
}

export class UnifiedToolRegistry {
  private readonly tools = new Map<string, UnifiedToolDef<unknown, unknown>>();

  register<TInput, TOutput>(def: UnifiedToolDef<TInput, TOutput>): this {
    if (!def.name.trim()) {
      throw new Error("Tool name must not be empty.");
    }
    this.tools.set(def.name, def as UnifiedToolDef<unknown, unknown>);
    return this;
  }

  has(name: string): boolean {
    return this.tools.has(name);
  }

  listMetadata(): ReadonlyArray<{
    name: string;
    description: string;
    tier: AgentActionTier;
  }> {
    return [...this.tools.values()].map((t) => ({
      name: t.name,
      description: t.description,
      tier: t.tier,
    }));
  }

  /**
   * Executes a registered tool through the budget & validation boundary.
   */
  async invoke<TOutput = unknown>(
    name: string,
    rawInput: unknown,
    ctx: ToolContext,
  ): Promise<ToolExecutionResult<TOutput>> {
    const def = this.tools.get(name);
    if (!def) {
      return { ok: false, error: `Unknown tool: "${name}"` };
    }

    const decision = ctx.budget.checkBeforeStep(def.estimatedTokens ?? 0);
    if (!decision.allowed) {
      return { ok: false, error: decision.reason ?? "Blocked by run budget." };
    }

    if (def.validate && !def.validate(rawInput)) {
      return { ok: false, error: `Invalid input payload for tool "${name}".` };
    }

    try {
      const output = (await def.execute(rawInput, ctx)) as TOutput;
      ctx.budget.recordStep(def.estimatedTokens ?? 0);
      return { ok: true, output };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { ok: false, error: message };
    }
  }
}
