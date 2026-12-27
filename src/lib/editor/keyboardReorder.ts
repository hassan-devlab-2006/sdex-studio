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
