/**
 * Undo and redo as a log of what changed, not a stack of whole documents.
 *
 * The editor kept a full copy of every project on every edit, fifty deep. Most edits change one block:
 * a style key, a word, a name. Storing the whole workspace to undo one word is memory the app then
 * pays for as the page grows.
 *
 * So an entry is one of two things:
 *  - nodes: the subtrees that changed, before and after, for the projects they changed in. Undoing it
 *    puts those subtrees back and touches nothing else.
 *  - snapshot: the whole list, for an edit that cannot be described that way - an insert, a delete, a
 *    move, a grouping, an agent run that rewrites a page. Anything structural, or any change the diff
 *    cannot pair up by id, is a snapshot, which is exactly what the editor did before.
 *
 * A node entry can always be undone as long as the blocks it names still exist. If one does not, the
 * log says so rather than half-applying an undo.
 */

import type { ForgeNode, ForgeProject } from "@/lib/ast/types";

/**
 * The file a step changed, when the project is linked to a folder.
 *
 * Undoing a linked edit is not only a canvas operation: the text is in somebody's file. So the step
 * carries what it needs to be undone properly - which file, what it said before, what it says now - and
 * the editor writes the old text back through the same path the edit took. Without this, undo would
 * move the canvas and leave the file alone, which is the one thing a linked project must never do.
 */
export type LinkedWrite = {
  projectId: string;
  /** Path relative to the linked folder. */
  file: string;
  /** The whole file as it was before the edit. */
  before: string;
  /** The whole file as the edit left it. */
  after: string;
};

export type UndoEntry = (
  | {
      kind: "nodes";
      label: string;
      before: Record<string, Record<string, ForgeNode>>;
      after: Record<string, Record<string, ForgeNode>>;
    }
  | { kind: "snapshot"; label: string; projects: ForgeProject[]; activeProjectId: string }
) & { linked?: LinkedWrite };

export type UndoLog = { past: UndoEntry[]; future: UndoEntry[] };

export const MAX_UNDO = 50;

export function emptyLog(): UndoLog {
  return { past: [], future: [] };
}

function index(root: ForgeNode): Map<string, ForgeNode> {
  const map = new Map<string, ForgeNode>();
  const walk = (node: ForgeNode) => {
    map.set(node.id, node);
    for (const child of node.children) walk(child);
  };
  walk(root);
  return map;
}

/**
 * Did anything about the project other than its tree change?
 *
 * The projects here are immutable: an edit builds a new object, so a field that did not change is the
 * same value. That makes the cheap answer exact - compare the values by identity - and the expensive
 * one (stringify, which on a project with edited sources is megabytes) only runs for a value that is
 * new but may still be equal.
 */
function asideChanged(before: ForgeProject, after: ForgeProject): boolean {
  const keysBefore = Object.keys(before).filter((key) => key !== "ast");
  const keysAfter = Object.keys(after).filter((key) => key !== "ast");
  if (keysBefore.length !== keysAfter.length) return true;
  for (const key of keysBefore) {
    if (!(key in after)) return true;
    const a = (before as unknown as Record<string, unknown>)[key];
    const b = (after as unknown as Record<string, unknown>)[key];
    if (a === b) continue;
    const bothObjects = typeof a === "object" && typeof b === "object" && a !== null && b !== null;
    if (bothObjects && JSON.stringify(a) === JSON.stringify(b)) continue;
    return true;
  }
  return false;
}

/**
 * What changed between two versions of the workspace, as node subtrees, or null when that is not a
 * faithful description (a project added or removed, an id that moved, a reordering, a change to the
 * project itself rather than its tree).
 */
export function nodeDiff(
  before: ForgeProject[],
  after: ForgeProject[],
): { before: Record<string, Record<string, ForgeNode>>; after: Record<string, Record<string, ForgeNode>> } | null {
  if (before.length !== after.length) return null;
  const beforeById = new Map(before.map((project) => [project.id, project]));
  const out: { before: Record<string, Record<string, ForgeNode>>; after: Record<string, Record<string, ForgeNode>> } = { before: {}, after: {} };
  for (const project of after) {
    const was = beforeById.get(project.id);
    if (!was) return null;
    if (was.ast === project.ast) {
      // The tree is untouched, so a node diff has nothing to say. Anything else that moved - a name,
      // the theme, edited sources - has to be a snapshot, or undo would restore the page and quietly
      // leave the rest of the change behind.
      if (asideChanged(was, project)) return null;
      continue;
    }
    if (asideChanged(was, project)) return null;
    const oldNodes = index(was.ast);
    const newNodes = index(project.ast);
    if (oldNodes.size !== newNodes.size) return null;
    const changedBefore: Record<string, ForgeNode> = {};
    const changedAfter: Record<string, ForgeNode> = {};
    for (const [id, node] of newNodes) {
      const old = oldNodes.get(id);
      if (!old) return null;
      if (old === node) continue;
      changedBefore[id] = old;
      changedAfter[id] = node;
    }
    const changedIds = Object.keys(changedBefore);
    if (changedIds.length && changedIds.length === newNodes.size) return null;
    if (changedIds.length) {
      out.before[project.id] = changedBefore;
      out.after[project.id] = changedAfter;
    }
  }
  return out;
}

/** One edit, recorded: a node diff when the change is node-local, a snapshot when it is not. */
export function record(log: UndoLog, label: string, before: ForgeProject[], after: ForgeProject[], activeProjectId: string, linked?: LinkedWrite): UndoLog {
  const diff = nodeDiff(before, after);
  // An edit that changed nothing gets no step: a dead undo is worse than no undo, because it looks
  // like the shortcut did something.
  if (diff && !Object.keys(diff.before).length) return log;
  const entry: UndoEntry = diff
    ? { kind: "nodes", label, before: diff.before, after: diff.after, ...(linked ? { linked } : {}) }
    : { kind: "snapshot", label, projects: before, activeProjectId, ...(linked ? { linked } : {}) };
  return { past: [...log.past.slice(-(MAX_UNDO - 1)), entry], future: [] };
}

function swap(projects: ForgeProject[], projectId: string, nodes: Record<string, ForgeNode>): ForgeProject[] | null {
  const project = projects.find((p) => p.id === projectId);
  if (!project) return null;
  const present = index(project.ast);
  for (const id of Object.keys(nodes)) if (!present.has(id)) return null;
  const replace = (node: ForgeNode): ForgeNode => {
    const next = nodes[node.id];
    if (next) return next;
    return { ...node, children: node.children.map(replace) };
  };
  return projects.map((p) => (p.id === projectId ? { ...p, ast: replace(p.ast) } : p));
}

export type UndoResult =
  | { projects: ForgeProject[]; log: UndoLog; label: string; activeProjectId?: string; linked?: LinkedWrite }
  | { refused: string };

/** Take one step back. The entry moves to the redo side, unchanged. */
export function undo(log: UndoLog, projects: ForgeProject[]): UndoResult {
  const entry = log.past[log.past.length - 1];
  if (!entry) return { refused: "nothing to undo" };
  if (entry.kind === "snapshot") {
    // The snapshot is the state this step left behind, so the step that undoes it is the state we are
    // standing in: that is what redo has to put back.
    const leaving: UndoEntry = { kind: "snapshot", label: entry.label, projects, activeProjectId: entry.activeProjectId, ...(entry.linked ? { linked: entry.linked } : {}) };
    return { projects: entry.projects, log: { past: log.past.slice(0, -1), future: [leaving, ...log.future] }, label: entry.label, activeProjectId: entry.activeProjectId, ...(entry.linked ? { linked: entry.linked } : {}) };
  }
  let next = projects;
  for (const [projectId, nodes] of Object.entries(entry.before)) {
    const applied = swap(next, projectId, nodes);
    if (!applied) return { refused: "a block this step changed is no longer there" };
    next = applied;
  }
  return { projects: next, log: { past: log.past.slice(0, -1), future: [entry, ...log.future] }, label: entry.label, ...(entry.linked ? { linked: entry.linked } : {}) };
}

/** Take one step forward again. */
export function redo(log: UndoLog, projects: ForgeProject[]): UndoResult {
  const entry = log.future[0];
  if (!entry) return { refused: "nothing to redo" };
  if (entry.kind === "snapshot") {
    return { projects: entry.projects, log: { past: [...log.past, entry], future: log.future.slice(1) }, label: entry.label, activeProjectId: entry.activeProjectId, ...(entry.linked ? { linked: entry.linked } : {}) };
  }
  let next = projects;
  for (const [projectId, nodes] of Object.entries(entry.after)) {
    const applied = swap(next, projectId, nodes);
    if (!applied) return { refused: "a block this step changed is no longer there" };
    next = applied;
  }
  return { projects: next, log: { past: [...log.past, entry], future: log.future.slice(1) }, label: entry.label, ...(entry.linked ? { linked: entry.linked } : {}) };
}
