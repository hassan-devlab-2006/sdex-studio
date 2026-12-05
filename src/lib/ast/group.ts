import type { ForgeNode } from "./types";
import { findNode, findParent, insertChild, isDescendant, removeNode, siblingIndex } from "./ops";

/**
 * Grouping and ungrouping, as real changes to the tree rather than a view-level trick.
 *
 * The group is an ordinary container node, so everything that already works on containers keeps
 * working on it: it shows in the layer tree, it can be dragged, renamed, styled and ungrouped
 * again. Each child moves into it untouched, style included, which is what makes grouping safe to
 * undo by ungrouping.
 */

/** Layout keys the group borrows from the container it lands in, so grouping does not reflow the page. */
const LAYOUT_KEYS = [
  "display",
  "flexDirection",
  "flexWrap",
  "alignItems",
  "justifyContent",
  "gap",
  "gridColumns",
  "gridTemplateColumns",
  "columnGap",
  "rowGap",
] as const;

export type GroupResult = { ast: ForgeNode; groupId: string; count: number } | { error: string };
export type UngroupResult = { ast: ForgeNode; childIds: string[]; parentId: string } | { error: string };

/** Wraps the selected blocks in a new container that sits where the first of them was. */
export function groupNodes(root: ForgeNode, ids: string[], newId: () => string): GroupResult {
  const wanted = [...new Set(ids)].filter((id) => id && id !== root.id);
  const found = wanted
    .map((id) => findNode(root, id))
    .filter((node): node is ForgeNode => Boolean(node));
  if (found.length < 2) return { error: "Select at least two blocks to group." };

  // A block inside another selected block would be moved twice; the outer one already carries it.
  const kept = found.filter(
    (node) => !found.some((other) => other.id !== node.id && isDescendant(root, other.id, node.id)),
  );

  const parent = findParent(root, kept[0].id);
  if (!parent) return { error: "That block has no container to group inside." };
  if (kept.some((node) => findParent(root, node.id)?.id !== parent.id)) {
    return { error: "Group blocks that sit inside the same container." };
  }

  const order = parent.children.map((child) => child.id);
  const inOrder = [...kept].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  const moving = new Set(inOrder.map((node) => node.id));
  const index = order.slice(0, order.indexOf(inOrder[0].id)).filter((id) => !moving.has(id)).length;

  const style: Record<string, string> = {};
  for (const key of LAYOUT_KEYS) {
    const value = parent.style?.[key];
    if (value) style[key] = value;
  }
  if (!style.display) {
    style.display = "flex";
    style.flexDirection = "column";
  }

  const group: ForgeNode = {
    id: newId(),
    type: "Box",
    name: "Group",
    props: {},
    style,
    children: inOrder,
    // Remember the slots the children came from. Grouped blocks do not have to be neighbours, so
    // the group's own index is not enough to put them back where they were.
    origin: { parentId: parent.id, order },
  };

  let ast = root;
  for (const node of inOrder) ast = removeNode(ast, node.id);
  ast = insertChild(ast, parent.id, group, index);
  return { ast, groupId: group.id, count: inOrder.length };
}

/**
 * Puts a group's children back where the group was, in order, each one keeping its own styles.
 *
 * When the group carries the sibling order it was made from, each child goes back into its own
 * slot, so grouping two blocks that were not neighbours is undone exactly rather than collapsing
 * them together. A group with no record (or one moved into a different container since) falls back
 * to dropping the children in at the group's index, in their current order.
 */
export function ungroupNode(root: ForgeNode, id: string): UngroupResult {
  const node = findNode(root, id);
  if (!node) return { error: "That block is not on the page." };
  if (!node.children.length) return { error: "That block has nothing inside it to ungroup." };
  const parent = findParent(root, id);
  if (!parent) return { error: "The page itself cannot be ungrouped." };

  const index = siblingIndex(root, id);
  const childIds = node.children.map((child) => child.id);
  const order = node.origin && node.origin.parentId === parent.id ? node.origin.order : null;
  const rank = (childId: string) => {
    const at = order ? order.indexOf(childId) : -1;
    return at < 0 ? Number.POSITIVE_INFINITY : at;
  };

  let ast = removeNode(root, id);
  node.children.forEach((child, offset) => {
    let at = index + offset;
    if (order) {
      // Land before the first sibling that used to sit after this child.
      const siblings = findNode(ast, parent.id)?.children ?? [];
      const mine = rank(child.id);
      const before = siblings.findIndex((sibling) => sibling.id !== child.id && rank(sibling.id) > mine);
      at = before >= 0 ? before : siblings.length;
    }
    ast = insertChild(ast, parent.id, child, at);
  });
  return { ast, childIds, parentId: parent.id };
}

/** True when the block is a container we created as a group (so the panel can offer ungroup). */
export function isGroupNode(node: ForgeNode | null | undefined): boolean {
  return Boolean(node && node.type === "Box" && node.name === "Group" && node.children.length > 0);
}
