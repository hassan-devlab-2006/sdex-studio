/**
 * Keyboard-accessible reordering helpers built on top of `fractionalOrder.ts`.
 *
 * Ensures drag-and-drop canvas ordering always has a first-class keyboard /
 * action-menu alternative that updates only the single moved node's order key.
 */

import { generateKeyBetween, sortByOrderKey } from "./fractionalOrder";

export interface ReorderPatch {
  readonly id: string;
  readonly nextKey: string;
  readonly fromIndex: number;
  readonly toIndex: number;
}

/**
 * Computes the minimal single-node fractional key change to move `itemId`
 * to `targetIndex` within `items`.
 * Returns `null` if the item is missing or already at the target position.
 */
export function moveItemToIndex<T extends { id: string }>(
  items: readonly T[],
  keys: Readonly<Record<string, string>>,
  itemId: string,
  targetIndex: number,
): ReorderPatch | null {
  const sorted = sortByOrderKey(items, keys);
  const fromIndex = sorted.findIndex((item) => item.id === itemId);
  if (fromIndex === -1) return null;

  const clampedTarget = Math.max(0, Math.min(sorted.length - 1, targetIndex));
  if (clampedTarget === fromIndex) return null;

  const withoutItem = sorted.filter((item) => item.id !== itemId);
  const prevItem = clampedTarget > 0 ? withoutItem[clampedTarget - 1] : null;
  const nextItem = clampedTarget < withoutItem.length ? withoutItem[clampedTarget] : null;

  const prevKey = prevItem ? (keys[prevItem.id] ?? null) : null;
  const nextKeyBound = nextItem ? (keys[nextItem.id] ?? null) : null;

  const nextKey = generateKeyBetween(prevKey, nextKeyBound);
  return {
    id: itemId,
    nextKey,
    fromIndex,
    toIndex: clampedTarget,
  };
}

export function moveItemUp<T extends { id: string }>(
  items: readonly T[],
  keys: Readonly<Record<string, string>>,
  itemId: string,
): ReorderPatch | null {
  const sorted = sortByOrderKey(items, keys);
  const idx = sorted.findIndex((item) => item.id === itemId);
  if (idx <= 0) return null;
  return moveItemToIndex(sorted, keys, itemId, idx - 1);
}

export function moveItemDown<T extends { id: string }>(
  items: readonly T[],
  keys: Readonly<Record<string, string>>,
  itemId: string,
): ReorderPatch | null {
  const sorted = sortByOrderKey(items, keys);
  const idx = sorted.findIndex((item) => item.id === itemId);
  if (idx === -1 || idx >= sorted.length - 1) return null;
  return moveItemToIndex(sorted, keys, itemId, idx + 1);
}

/**
 * The same move for a tree that keeps its order as array position instead of a fractional key.
 *
 * The editor's AST has no order column: a block sits where its index puts it, so the patch the
 * key-based helpers return has nowhere to be stored. The index arithmetic is the part both routes
 * need, and it lives here so a keyboard move and a drag can never disagree about where a block lands.
 */
export function reorderArray<T>(items: readonly T[], from: number, direction: -1 | 1): readonly T[] | null {
  const to = from + direction;
  if (from < 0 || to < 0 || to >= items.length) return null;
  const next = [...items];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved as T);
  return next;
}
