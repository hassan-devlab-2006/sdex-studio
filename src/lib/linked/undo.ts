/**
 * Undoing a linked edit is a write, so it gets the same care as the edit did.
 *
 * The step carries the whole file before and after. Undo puts the earlier text back, redo puts the later
 * one back, and both go through the same path the edit took. The one thing that must never happen is
 * writing over a version somebody else has since changed: if the file on disk is not the text this step
 * produced, the undo is refused and nothing is written, because the person's newer change outranks our
 * history.
 */

import type { LinkedWrite } from "@/lib/editor/undoLog";

export type UndoDirection = "undo" | "redo";

export type UndoPlan =
  | { action: "none" }
  | { action: "write"; file: string; text: string; expected: string }
  | { action: "refuse"; message: string };

export function planLinkedUndo(linked: LinkedWrite | undefined, direction: UndoDirection, diskText: string | null): UndoPlan {
  if (!linked) return { action: "none" };
  const verb = direction === "undo" ? "undoing it" : "redoing it";
  if (diskText === null) {
    return { action: "refuse", message: `That file is not in the folder any more, so ${verb} here would have nothing to write to.` };
  }
  // Undo expects the file to still hold what the edit wrote; redo expects what the undo put back.
  const expected = direction === "undo" ? linked.after : linked.before;
  const target = direction === "undo" ? linked.before : linked.after;
  if (diskText !== expected) {
    return {
      action: "refuse",
      message: `That file changed on disk since this edit, so ${verb} here would throw that change away. Nothing was written.`,
    };
  }
  return { action: "write", file: linked.file, text: target, expected };
}
