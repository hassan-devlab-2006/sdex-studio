/**
 * Default safe, typed foundation tools registered into `UnifiedToolRegistry`.
 *
 * Shared cleanly between the internal agent SDK and the MCP adapter so both
 * operate on the same low-token ARIA vision and Reference-to-Build contracts.
 */

import {
  captureAriaSnapshot,
  type VisionObservation,
} from "./ariaVision";
import {
  buildReferencePack,
  type ReferenceBuildPack,
  type ReferenceSelectionSlot,
} from "./referenceToBuild";
import { UnifiedToolRegistry } from "./toolRegistry";
import { diffAriaSnapshots, type AriaStructuralDiff } from "./visualDiff";

export interface DefaultToolBindings {
  /** Resolves the active DOM root for the requested project canvas. */
  getCanvasRoot: (projectId: string) => Element | null;
  /** Returns pinned user reference selections for Reference-to-Build. */
  getPinnedReferences: () => readonly ReferenceSelectionSlot[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function createDefaultToolRegistry(
  bindings: DefaultToolBindings,
): UnifiedToolRegistry {
  const registry = new UnifiedToolRegistry();

  registry.register<{ scopeLabel?: string; maxNodes?: number }, VisionObservation>({
    name: "read_canvas_aria",
    description: "Read a compact scoped ARIA snapshot of the active project canvas",
    tier: "safe",
    estimatedTokens: 600,
    validate(input): input is { scopeLabel?: string; maxNodes?: number } {
      if (input === undefined || input === null) return true;
      return isObject(input);
    },
    async execute(input, ctx) {
      const root = bindings.getCanvasRoot(ctx.projectId);
      if (!root) {
        throw new Error(`Canvas root not found for project "${ctx.projectId}".`);
      }
      return captureAriaSnapshot(root, input?.scopeLabel ?? ctx.projectId, {
        maxNodes: input?.maxNodes ?? 200,
      });
    },
  });

  registry.register<{ before: VisionObservation; after: VisionObservation }, AriaStructuralDiff>({
    name: "diff_canvas_aria",
    description: "Summarize added and removed nodes between two ARIA snapshots",
    tier: "safe",
    estimatedTokens: 200,
    validate(input): input is { before: VisionObservation; after: VisionObservation } {
      return isObject(input) && isObject(input.before) && isObject(input.after);
    },
    async execute(input) {
      return diffAriaSnapshots(input.before, input.after);
    },
  });

  registry.register<{ goal: string }, ReferenceBuildPack>({
    name: "build_reference_pack",
    description: "Bundle pinned cross-project user selections into a Reference-to-Build prompt pack",
    tier: "safe",
    estimatedTokens: 450,
    validate(input): input is { goal: string } {
      return isObject(input) && typeof input.goal === "string";
    },
    async execute(input) {
      return buildReferencePack(input.goal, bindings.getPinnedReferences());
    },
  });

  return registry;
}
