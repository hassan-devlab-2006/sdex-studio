/**
 * Atomic cross-project drag-and-drop preparation helper.
 *
 * Combines:
 * 1. `nodeGuard.ts` — iterative subtree cloning & collision-free ID remapping.
 * 2. `fractionalOrder.ts` — O(1) insertion key between target neighbors.
 * 3. `styleIsolation.ts` — `@layer` cascade isolation + RTL logical property conversion.
 */

import { generateKeyBetween } from "./fractionalOrder";
import {
  cloneSubtreeWithUniqueIds,
  type GenericAstNode,
} from "./nodeGuard";
import { isolateImportedStylesheet, stampImported } from "./styleIsolation";

export interface CrossProjectDropInput<T extends GenericAstNode> {
  readonly sourceProjectId: string;
  readonly sourceNode: T;
  readonly sourceCss?: string;
  readonly targetExistingIds: ReadonlySet<string>;
  readonly prevSiblingOrderKey: string | null;
  readonly nextSiblingOrderKey: string | null;
}

export interface PreparedCrossProjectDrop<T extends GenericAstNode> {
  readonly clonedNode: T;
  readonly idMap: Readonly<Record<string, string>>;
  readonly nodeCount: number;
  readonly orderKey: string;
  readonly isolatedCss: string;
}

/**
 * Prepares a section dragged from one open project so it can be inserted into
 * another project in a single clean, reversible JSON-patch transaction.
 */
export function prepareCrossProjectDrop<T extends GenericAstNode>(
  input: CrossProjectDropInput<T>,
): PreparedCrossProjectDrop<T> {
  const { node: clonedNode, idMap, nodeCount } = cloneSubtreeWithUniqueIds(
    input.sourceNode,
    input.targetExistingIds,
    { idPrefix: `rmx_${input.sourceProjectId.slice(0, 6)}` },
  );

  const orderKey = generateKeyBetween(
    input.prevSiblingOrderKey,
    input.nextSiblingOrderKey,
  );

  const isolatedCss =
    input.sourceCss && input.sourceCss.trim().length > 0
      ? isolateImportedStylesheet(input.sourceCss, input.sourceProjectId)
      : "";

  return {
    // The block knows where it came from, so the canvas can keep its rules inside a layer of its own.
    clonedNode: Object.assign({}, clonedNode, stampImported({}, input.sourceProjectId, input.sourceCss)),
    idMap,
    nodeCount,
    orderKey,
    isolatedCss,
  };
}
