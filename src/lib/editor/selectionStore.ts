/**
 * Which blocks are selected.
 *
 * A click on a block is the most repeated action in the editor. While the selection lived in the
 * editor's own state, every click re-rendered the shell, both previews and the whole layer tree:
 * on a 2,501-node document that meant rebuilding every tree node and about 50ms of work before the
 * highlight moved one row. Here the selection is a store with the same shape as the drag and text
 * session stores: a block asks whether it is selected, a tree row asks the same, the right panel
 * asks for the nodes it should show, and nothing else renders at all.
 */

import { useMemo, useSyncExternalStore } from "react";
import type { Selection } from "@/lib/ast/types";

export type SelectionState = {
  /** The anchor: the block the properties panel and the keyboard act on. */
  selection: Selection;
  /** Everything picked with shift-click or a marquee, in the order it was picked. */
  multi: string[];
};

const empty: SelectionState = { selection: null, multi: [] };

let state: SelectionState = empty;
const listeners = new Set<() => void>();

function publish(next: SelectionState) {
  if (next.selection === state.selection && next.multi === state.multi) return;
  state = next;
  for (const listener of listeners) listener();
}

/** Ids for one project, anchor first, no duplicates. */
function idsOf(snapshot: SelectionState, projectId: string | null | undefined): string[] {
  const anchor = snapshot.selection;
  if (!anchor || !projectId || anchor.projectId !== projectId) return [];
  const out = [anchor.nodeId];
  for (const id of snapshot.multi) if (id !== anchor.nodeId && !out.includes(id)) out.push(id);
  return out;
}

const NO_SUBSCRIBE = () => () => {};

export const selectionStore = {
  /** The whole state. The object only changes when something actually changed, so it is a safe snapshot. */
  get(): SelectionState {
    return state;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  /** The block the keyboard and the properties panel act on, or null. */
  anchor(): Selection {
    return state.selection;
  },
  idsFor(projectId: string | null | undefined): string[] {
    return idsOf(state, projectId);
  },
  /** Whether this block is part of the selection. A primitive, so a block redraws only when it changes. */
  has(id: string): boolean {
    const anchor = state.selection;
    return !!anchor && (anchor.nodeId === id || state.multi.includes(id));
  },
  /** Pick one block outright: it becomes the anchor and the whole selection. */
  select(projectId: string, nodeId: string) {
    if (state.selection?.projectId === projectId && state.selection.nodeId === nodeId && state.multi.length === 1 && state.multi[0] === nodeId) return;
    publish({ selection: { projectId, nodeId }, multi: [nodeId] });
  },
  /** Shift or ctrl/cmd on a block: add it to the selection, or take it out when it was already in. */
  toggle(projectId: string, nodeId: string) {
    const anchor = state.selection;
    const base = anchor && anchor.projectId === projectId ? (state.multi.length ? state.multi : [anchor.nodeId]) : [];
    const next = base.includes(nodeId) ? base.filter((id) => id !== nodeId) : [...base, nodeId];
    publish({ selection: next.length ? { projectId, nodeId: next[next.length - 1] } : null, multi: next });
  },
  /** A whole set at once, from a marquee or the layer tree. The anchor defaults to the last id. */
  selectMany(projectId: string, ids: string[], anchorId?: string) {
    if (!ids.length) {
      publish(empty);
      return;
    }
    const anchor = anchorId && ids.includes(anchorId) ? anchorId : ids[ids.length - 1];
    publish({ selection: { projectId, nodeId: anchor }, multi: ids });
  },
  /** Both halves in one change, so a subscriber renders once. */
  setAll(selection: Selection, multi: string[]) {
    publish({ selection, multi });
  },
  setSelection(selection: Selection) {
    if (selection === state.selection) return;
    publish({ ...state, selection });
  },
  setMulti(multi: string[]) {
    if (multi === state.multi) return;
    publish({ ...state, multi });
  },
  clear() {
    publish(empty);
  },
};

/** The whole selection, for the few components that must redraw whenever it changes. */
export function useSelectionState(): SelectionState {
  return useSyncExternalStore(selectionStore.subscribe, selectionStore.get, () => empty);
}

/** The ids selected in one project, anchor first. */
export function useSelectionIds(projectId: string | null | undefined): string[] {
  const snapshot = useSelectionState();
  return useMemo(() => idsOf(snapshot, projectId), [snapshot, projectId]);
}

/**
 * Whether one block is selected. `enabled` is false in previews that only show the tree (the home
 * screen thumbnails, the library), so those never subscribe and never redraw.
 */
export function useIsSelected(id: string, enabled = true): boolean {
  return useSyncExternalStore(
    enabled ? selectionStore.subscribe : NO_SUBSCRIBE,
    () => selectionStore.has(id),
    () => false,
  );
}

/** Whether anything at all is selected: a boolean, so a shell that only needs that redraws twice a session. */
export function useHasSelection(): boolean {
  return useSyncExternalStore(selectionStore.subscribe, () => !!selectionStore.get().selection, () => false);
}
