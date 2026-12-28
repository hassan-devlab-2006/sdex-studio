/**
 * Order keys on the children of a node.
 *
 * A block has always sat where its index puts it, which is fine until an insert or a move has to
 * renumber everything after it, and a save of a large page rewrites the whole array to say what
 * everybody already knew. A fractional key per child says the same thing in one string: a new block
 * between two others gets a key between theirs, and nothing else changes.
 *
 * The field is optional and additive. A document saved before it existed has none, and `withOrderKeys`
 * fills them in on load - once, from the order the array is already in - so nothing about how a page
 * looks or exports changes. Reading the document still uses the array: this is a key that is kept
 * correct, not a second source of truth that could disagree with the first.
 */

import { assignInitialOrderKeys } from "@/lib/editor/fractionalOrder";
import type { ForgeNode, ForgeProject } from "./types";

function needsKeys(node: ForgeNode): boolean {
  if (!node.children.length) return false;
  if (node.children.some((child) => !child.order)) return true;
  return node.children.some((child) => needsKeys(child));
}

/**
 * The same tree with an order key on every child that lacks one. Returns the node it was given,
 * untouched, when every key is already there: a loaded document is not copied for no reason, and the
 * canvas is not asked to redraw for a migration that changed nothing.
 */
export function withOrderKeys(node: ForgeNode): ForgeNode {
  if (!needsKeys(node)) return node;
  const keys = node.children.length ? assignInitialOrderKeys(node.children) : {};
  const children = node.children.map((child) => {
    const withKey = child.order ? child : { ...child, order: keys[child.id] ?? child.order };
    return withOrderKeys(withKey);
  });
  return { ...node, children };
}

/** How many nodes carry a key, for the migration test and for the honest count in a bug report. */
export function countOrderKeys(node: ForgeNode): { withKey: number; without: number } {
  let withKey = 0;
  let without = 0;
  const walk = (n: ForgeNode) => {
    if (n.order) withKey += 1;
    else without += 1;
    for (const child of n.children) walk(child);
  };
  walk(node);
  return { withKey, without };
}

/**
 * A loaded project, with the order keys it was saved without.
 *
 * This is deliberately NOT part of sanitizeProject. Sanitising is also how the code-to-canvas sync
 * asks "is this document already in its normal form?", and it answers by comparing the sanitised tree
 * with the original; a migration that adds a field would make every project look abnormal and the
 * sync would refuse to map anything. So the migration runs where a project is loaded, and nowhere
 * that has to be able to say "this tree is already fine as it is".
 */
export function migrateProject(project: ForgeProject): ForgeProject {
  const ast = withOrderKeys(project.ast);
  return ast === project.ast ? project : { ...project, ast };
}
