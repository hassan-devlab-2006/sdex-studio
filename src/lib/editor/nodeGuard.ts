/**
 * Safe cross-project subtree cloning and ID collision guard.
 *
 * When a user drags a section from Project A into Project B, duplicate IDs or
 * deeply nested malformed trees can break selection, undo/redo, or drag handles.
 * Uses an iterative stack (no recursive stack overflow) and remaps colliding IDs.
 */

export interface GenericAstNode {
  readonly id: string;
  readonly children?: readonly GenericAstNode[];
  readonly [key: string]: unknown;
}

export interface RemapResult<T extends GenericAstNode> {
  readonly node: T;
  readonly idMap: Readonly<Record<string, string>>;
  readonly nodeCount: number;
}

/**
 * Iterative node counter with hard safety cap to guard against cyclic or runaway trees.
 */
export function countNodesIterative(root: GenericAstNode, maxNodes = 25_000): number {
  const stack: GenericAstNode[] = [root];
  let count = 0;

  while (stack.length > 0) {
    const current = stack.pop()!;
    count += 1;
    if (count > maxNodes) {
      throw new Error(`AST subtree exceeds safety limit of ${maxNodes} nodes.`);
    }
    const children = current.children;
    if (Array.isArray(children)) {
      for (let i = children.length - 1; i >= 0; i--) {
        stack.push(children[i]);
      }
    }
  }

  return count;
}

/**
 * Collects all IDs present in a tree iteratively.
 */
export function collectNodeIds(root: GenericAstNode, maxNodes = 25_000): Set<string> {
  const ids = new Set<string>();
  const stack: GenericAstNode[] = [root];
  let count = 0;

  while (stack.length > 0) {
    const current = stack.pop()!;
    count += 1;
    if (count > maxNodes) {
      throw new Error(`AST subtree exceeds safety limit of ${maxNodes} nodes.`);
    }
    ids.add(current.id);
    if (Array.isArray(current.children)) {
      for (let i = current.children.length - 1; i >= 0; i--) {
        stack.push(current.children[i]);
      }
    }
  }

  return ids;
}

/**
 * Clones a dragged subtree and remaps every node ID that collides with `existingIds`
 * (or every node ID when `alwaysRemap` is true) using a deterministic prefix/suffix.
 */
export function cloneSubtreeWithUniqueIds<T extends GenericAstNode>(
  root: T,
  existingIds: ReadonlySet<string>,
  options: {
    idPrefix?: string;
    alwaysRemap?: boolean;
    maxNodes?: number;
  } = {},
): RemapResult<T> {
  const maxNodes = options.maxNodes ?? 25_000;
  const prefix = options.idPrefix ?? "rmx";
  const alwaysRemap = options.alwaysRemap ?? true;

  const taken = new Set<string>(existingIds);
  const idMap: Record<string, string> = {};
  let nodeCount = 0;
  let seq = 0;

  function allocateId(originalId: string): string {
    if (!alwaysRemap && !taken.has(originalId)) {
      taken.add(originalId);
      idMap[originalId] = originalId;
      return originalId;
    }

    let candidate = `${prefix}_${originalId}`;
    while (taken.has(candidate)) {
      seq += 1;
      candidate = `${prefix}_${originalId}_${seq.toString(36)}`;
    }
    taken.add(candidate);
    idMap[originalId] = candidate;
    return candidate;
  }

  // Iterative post-order clone to avoid call-stack overflow on deep trees.
  const visitStack: Array<{ node: GenericAstNode; expanded: boolean }> = [
    { node: root, expanded: false },
  ];
  const clonedByRef = new WeakMap<GenericAstNode, GenericAstNode>();

  while (visitStack.length > 0) {
    const frame = visitStack.pop()!;
    const current = frame.node;

    if (!frame.expanded) {
      nodeCount += 1;
      if (nodeCount > maxNodes) {
        throw new Error(`AST subtree exceeds safety limit of ${maxNodes} nodes.`);
      }
      visitStack.push({ node: current, expanded: true });
      if (Array.isArray(current.children)) {
        for (let i = current.children.length - 1; i >= 0; i--) {
          visitStack.push({ node: current.children[i], expanded: false });
        }
      }
      continue;
    }

    const nextId = allocateId(current.id);
    const nextChildren = Array.isArray(current.children)
      ? current.children.map((child) => clonedByRef.get(child) ?? child)
      : undefined;

    const cloned: GenericAstNode = {
      ...current,
      id: nextId,
      ...(nextChildren !== undefined ? { children: nextChildren } : {}),
    };
    clonedByRef.set(current, cloned);
  }

  return {
    node: (clonedByRef.get(root) ?? root) as T,
    idMap,
    nodeCount,
  };
}
