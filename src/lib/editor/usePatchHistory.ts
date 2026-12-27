"use client";

import { useCallback, useMemo, useState } from "react";
import {
  beginTransaction,
  canRedo,
  canUndo,
  commitChange,
  commitTransaction,
  createHistoryState,
  getAuditLog,
  redo as redoHistory,
  rollbackTransaction,
  undo as undoHistory,
  type HistoryActor,
  type HistoryState,
} from "./patchHistory";

/**
 * React hook wrapping `patchHistory.ts` for drop-in use inside `Editor.tsx`.
 * Tracks the document state and its bounded JSON-patch undo/redo stack together
 * so edits and agent transactions remain atomic.
 */
export function usePatchHistory<T extends object>(initialState: T, maxEntries = 100) {
  const [bundle, setBundle] = useState<{ state: T; history: HistoryState }>(() => ({
    state: initialState,
    history: createHistoryState(maxEntries),
  }));

  const apply = useCallback(
    (recipe: (draft: T) => void, label: string, actor: HistoryActor = "user") => {
      setBundle((prev) => {
        const res = commitChange(prev.state, prev.history, recipe, { label, actor });
        return { state: res.nextState, history: res.history };
      });
    },
    [],
  );

  const beginTx = useCallback((label: string, actor: HistoryActor = "agent") => {
    setBundle((prev) => ({
      ...prev,
      history: beginTransaction(prev.history, label, actor),
    }));
  }, []);

  const commitTx = useCallback(() => {
    setBundle((prev) => ({
      ...prev,
      history: commitTransaction(prev.history),
    }));
  }, []);

  const rollbackTx = useCallback(() => {
    setBundle((prev) => {
      const res = rollbackTransaction(prev.state, prev.history);
      return { state: res.nextState, history: res.history };
    });
  }, []);

  const undo = useCallback(() => {
    setBundle((prev) => {
      const res = undoHistory(prev.state, prev.history);
      return { state: res.nextState, history: res.history };
    });
  }, []);

  const redo = useCallback(() => {
    setBundle((prev) => {
      const res = redoHistory(prev.state, prev.history);
      return { state: res.nextState, history: res.history };
    });
  }, []);

  const reset = useCallback(
    (nextState: T) => {
      setBundle({ state: nextState, history: createHistoryState(maxEntries) });
    },
    [maxEntries],
  );

  const auditLog = useMemo(() => getAuditLog(bundle.history), [bundle.history]);

  return {
    state: bundle.state,
    history: bundle.history,
    apply,
    beginTx,
    commitTx,
    rollbackTx,
    undo,
    redo,
    reset,
    canUndo: canUndo(bundle.history),
    canRedo: canRedo(bundle.history),
    hasOpenTransaction: bundle.history.activeTransaction !== null,
    auditLog,
  };
}
