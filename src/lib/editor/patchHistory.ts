/**
 * JSON Patch-based Undo/Redo history with atomic Agent Run transactions.
 *
 * Uses `immer` patches (already installed in package.json) so each history step
 * stores only the minimal forward/inverse diff rather than duplicating full AST snapshots.
 * Multiple tool edits inside one agent run can be grouped into a single rollback unit.
 */

import {
  applyPatches,
  enablePatches,
  produceWithPatches,
  type Patch,
} from "immer";

enablePatches();

export type HistoryActor = "user" | "agent" | "mcp" | "system";

export interface HistoryEntry {
  readonly id: string;
  readonly label: string;
  readonly actor: HistoryActor;
  readonly timestamp: number;
  readonly patches: readonly Patch[];
  readonly inversePatches: readonly Patch[];
  readonly stepCount: number;
}

export interface HistoryState {
  readonly undoStack: readonly HistoryEntry[];
  readonly redoStack: readonly HistoryEntry[];
  readonly activeTransaction: {
    readonly id: string;
    readonly label: string;
    readonly actor: HistoryActor;
    readonly startedAt: number;
    readonly patches: Patch[];
    readonly inversePatches: Patch[];
    readonly stepCount: number;
  } | null;
  readonly maxEntries: number;
}

export interface ApplyResult<T> {
  readonly nextState: T;
  readonly history: HistoryState;
}

let seq = 0;
function makeEntryId(prefix: string): string {
  seq += 1;
  return `${prefix}_${Date.now().toString(36)}_${seq.toString(36)}`;
}

export function createHistoryState(maxEntries = 100): HistoryState {
  return {
    undoStack: [],
    redoStack: [],
    activeTransaction: null,
    maxEntries: Math.max(1, maxEntries),
  };
}

function pushEntry(
  stack: readonly HistoryEntry[],
  entry: HistoryEntry,
  maxEntries: number,
): readonly HistoryEntry[] {
  const next = [...stack, entry];
  return next.length > maxEntries ? next.slice(next.length - maxEntries) : next;
}

/**
 * Applies a mutation recipe and records its minimal JSON patch in history.
 * If an agent/user transaction is open, the diff is buffered into that transaction
 * instead of pushing a separate undo step.
 */
export function commitChange<T extends object>(
  currentState: T,
  history: HistoryState,
  recipe: (draft: T) => void,
  meta: { label: string; actor?: HistoryActor },
): ApplyResult<T> {
  const [nextState, patches, inversePatches] = produceWithPatches(currentState, recipe);
  if (patches.length === 0) {
    return { nextState: currentState, history };
  }

  if (history.activeTransaction) {
    const tx = history.activeTransaction;
    return {
      nextState,
      history: {
        ...history,
        activeTransaction: {
          ...tx,
          patches: [...tx.patches, ...patches],
          inversePatches: [...inversePatches, ...tx.inversePatches],
          stepCount: tx.stepCount + 1,
        },
      },
    };
  }

  const entry: HistoryEntry = {
    id: makeEntryId("h"),
    label: meta.label,
    actor: meta.actor ?? "user",
    timestamp: Date.now(),
    patches,
    inversePatches,
    stepCount: 1,
  };

  return {
    nextState,
    history: {
      ...history,
      undoStack: pushEntry(history.undoStack, entry, history.maxEntries),
      redoStack: [],
    },
  };
}

/**
 * Opens a grouped transaction (for example, one multi-step AI agent run).
 */
export function beginTransaction(
  history: HistoryState,
  label: string,
  actor: HistoryActor = "agent",
): HistoryState {
  if (history.activeTransaction) {
    return history;
  }
  return {
    ...history,
    activeTransaction: {
      id: makeEntryId("tx"),
      label,
      actor,
      startedAt: Date.now(),
      patches: [],
      inversePatches: [],
      stepCount: 0,
    },
  };
}

/**
 * Finalizes the open transaction as a single atomic Undo entry.
 */
export function commitTransaction(history: HistoryState): HistoryState {
  const tx = history.activeTransaction;
  if (!tx) return history;
  if (tx.patches.length === 0) {
    return { ...history, activeTransaction: null };
  }

  const entry: HistoryEntry = {
    id: tx.id,
    label: tx.label,
    actor: tx.actor,
    timestamp: tx.startedAt,
    patches: tx.patches,
    inversePatches: tx.inversePatches,
    stepCount: tx.stepCount,
  };

  return {
    ...history,
    undoStack: pushEntry(history.undoStack, entry, history.maxEntries),
    redoStack: [],
    activeTransaction: null,
  };
}

/**
 * Reverts every buffered change in the currently open transaction in one shot.
 */
export function rollbackTransaction<T extends object>(
  currentState: T,
  history: HistoryState,
): ApplyResult<T> {
  const tx = history.activeTransaction;
  if (!tx) {
    return { nextState: currentState, history };
  }
  const nextState =
    tx.inversePatches.length > 0
      ? applyPatches(currentState, tx.inversePatches)
      : currentState;

  return {
    nextState,
    history: {
      ...history,
      activeTransaction: null,
    },
  };
}

export function canUndo(history: HistoryState): boolean {
  return history.undoStack.length > 0 && history.activeTransaction === null;
}

export function canRedo(history: HistoryState): boolean {
  return history.redoStack.length > 0 && history.activeTransaction === null;
}

export function undo<T extends object>(
  currentState: T,
  history: HistoryState,
): ApplyResult<T> {
  if (!canUndo(history)) {
    return { nextState: currentState, history };
  }
  const entry = history.undoStack[history.undoStack.length - 1];
  const nextState = applyPatches(currentState, [...entry.inversePatches]);
  return {
    nextState,
    history: {
      ...history,
      undoStack: history.undoStack.slice(0, -1),
      redoStack: [...history.redoStack, entry],
    },
  };
}

export function redo<T extends object>(
  currentState: T,
  history: HistoryState,
): ApplyResult<T> {
  if (!canRedo(history)) {
    return { nextState: currentState, history };
  }
  const entry = history.redoStack[history.redoStack.length - 1];
  const nextState = applyPatches(currentState, [...entry.patches]);
  return {
    nextState,
    history: {
      ...history,
      undoStack: [...history.undoStack, entry],
      redoStack: history.redoStack.slice(0, -1),
    },
  };
}

/**
 * Lightweight audit projection for transparency / agent activity logs.
 */
export function getAuditLog(history: HistoryState): ReadonlyArray<{
  id: string;
  label: string;
  actor: HistoryActor;
  timestamp: number;
  patchCount: number;
  stepCount: number;
}> {
  return history.undoStack.map((entry) => ({
    id: entry.id,
    label: entry.label,
    actor: entry.actor,
    timestamp: entry.timestamp,
    patchCount: entry.patches.length,
    stepCount: entry.stepCount,
  }));
}
