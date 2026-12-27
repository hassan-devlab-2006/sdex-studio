/**
 * Framework-agnostic MCP adapter over `UnifiedToolRegistry`.
 *
 * Exposes `listTools()` and `callTool()` with built-in:
 * - 3-tier permission checking (`safe` / `risky` / `destructive`)
 * - tool-boundary run budget guardrails
 * - live Ghost Cursor event emission for in-app visibility
 */

import {
  emitGhostCursorEvent,
  type GhostCursorState,
} from "./ghostCursorState";
import {
  evaluateToolPermission,
  type PermissionDecision,
  type PermissionPolicyState,
} from "./permissionPolicy";
import type { AgentRunBudget } from "./runBudget";
import type { UnifiedToolRegistry } from "./toolRegistry";

export interface McpToolCallRequest {
  readonly name: string;
  readonly arguments: unknown;
  readonly projectId: string;
  readonly targetNodeId?: string;
}

export interface McpToolCallResponse<TOutput = unknown> {
  readonly status: "ok" | "needs_approval" | "denied" | "error";
  readonly output?: TOutput;
  readonly error?: string;
  readonly permission?: PermissionDecision;
  readonly nextCursorState: GhostCursorState;
}

export function createMcpAdapter(registry: UnifiedToolRegistry) {
  return {
    listTools() {
      return registry.listMetadata();
    },

    async callTool<TOutput = unknown>(
      request: McpToolCallRequest,
      deps: {
        budget: AgentRunBudget;
        policy: PermissionPolicyState;
        cursorState: GhostCursorState;
      },
    ): Promise<McpToolCallResponse<TOutput>> {
      const meta = registry.listMetadata().find((t) => t.name === request.name);
      if (!meta) {
        return {
          status: "error",
          error: `Unknown tool: "${request.name}"`,
          nextCursorState: deps.cursorState,
        };
      }

      const permission = evaluateToolPermission(deps.policy, meta.name, meta.tier);
      if (permission.outcome === "deny") {
        return {
          status: "denied",
          error: permission.reason,
          permission,
          nextCursorState: emitGhostCursorEvent(deps.cursorState, {
            toolName: meta.name,
            label: `Blocked: ${meta.name}`,
            phase: "error",
            tier: meta.tier,
            target: { projectId: request.projectId, nodeId: request.targetNodeId },
          }),
        };
      }

      if (permission.outcome === "prompt") {
        return {
          status: "needs_approval",
          permission,
          nextCursorState: emitGhostCursorEvent(deps.cursorState, {
            toolName: meta.name,
            label: `Waiting for approval: ${meta.name}`,
            phase: "hovering",
            tier: meta.tier,
            target: { projectId: request.projectId, nodeId: request.targetNodeId },
          }),
        };
      }

      const actingCursor = emitGhostCursorEvent(deps.cursorState, {
        toolName: meta.name,
        label: meta.description,
        phase: "acting",
        tier: meta.tier,
        target: { projectId: request.projectId, nodeId: request.targetNodeId },
      });

      const result = await registry.invoke<TOutput>(meta.name, request.arguments, {
        actor: "mcp",
        projectId: request.projectId,
        budget: deps.budget,
        signal: deps.budget.signal,
      });

      if (!result.ok) {
        return {
          status: "error",
          error: result.error,
          permission,
          nextCursorState: emitGhostCursorEvent(actingCursor, {
            toolName: meta.name,
            label: `Failed: ${meta.name}`,
            phase: "error",
            tier: meta.tier,
            target: { projectId: request.projectId, nodeId: request.targetNodeId },
          }),
        };
      }

      return {
        status: "ok",
        output: result.output,
        permission,
        nextCursorState: emitGhostCursorEvent(actingCursor, {
          toolName: meta.name,
          label: `Done: ${meta.name}`,
          phase: "done",
          tier: meta.tier,
          target: { projectId: request.projectId, nodeId: request.targetNodeId },
        }),
      };
    },
  };
}
