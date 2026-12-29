/**
 * What a linked project's preview runs.
 *
 * An unlinked project runs the files the editor generates from its tree, which is what the export
 * dialog shows. A linked one runs the folder: those are the files the person actually maintains, so
 * that is what a click has to hit and what a change has to come back from. When the folder cannot be
 * read - no shell, or a read that failed - the preview falls back to the generated export and says so,
 * rather than showing a page that is silently not the person's app.
 */

import type { ForgeProject } from "@/lib/ast/types";
import { getProjectExportFiles } from "@/lib/codegen/code-overrides";
import { folderBridge, folderLabel } from "./bridge";
import { instrumentSources } from "./client";

export type PreviewSource = { path: string; content: string };

export type LinkedPreviewState = {
  /** "export" is an unlinked project; "linked" edits the folder; "read-only" cannot reach it. */
  mode: "export" | "linked" | "read-only";
  /** What the preview chrome says, or null when there is nothing to say. */
  line: string | null;
};

/**
 * What a linked project's preview can actually do, said in the chrome before anything is run.
 *
 * Linking reads and writes the folder through the desktop shell. Without it - the hosted app, or the
 * browser - there is no way to reach that folder at all, so the preview is a picture of the generated
 * export and nothing more. That is a boundary, not a failure, and the difference matters: a person who
 * clicks and gets nothing needs to know it is because the folder is on another machine, not because
 * the feature is broken. So it is a line that stays, not a toast that disappears.
 */
export function linkedPreviewState(options: { folderPath?: string | null; hasShell: boolean }): LinkedPreviewState {
  if (!options.folderPath) return { mode: "export", line: null };
  const name = folderLabel(options.folderPath) ?? "a folder";
  if (options.hasShell) return { mode: "linked", line: null };
  return {
    mode: "read-only",
    line: `Linked to ${name}. A linked project reads and writes that folder on the computer that holds it, so this preview is read-only.`,
  };
}

export type PreviewSources = {
  files: PreviewSource[];
  /** True when these are the folder's own files rather than the generated export. */
  fromFolder: boolean;
  /** Said out loud in the preview header when the folder could not be used. */
  note?: string;
};

export function generatedSources(project: ForgeProject): PreviewSource[] {
  return getProjectExportFiles(project).map(({ path, content }) => ({ path, content }));
}

export async function previewSourcesFor(project: ForgeProject): Promise<PreviewSources> {
  const root = project.folderPath;
  if (!root) return { files: generatedSources(project), fromFolder: false };

  const bridge = folderBridge();
  if (!bridge) {
    return {
      files: generatedSources(project),
      fromFolder: false,
      note: `Linking a folder needs the desktop app, so this preview is running the generated export instead of ${folderLabel(root)}.`,
    };
  }

  const read = await bridge.read(root).catch((error: unknown) => ({
    ok: false as const,
    error: error instanceof Error ? error.message : "the folder could not be read",
  }));
  if (!read.ok || !Array.isArray(read.files) || !read.files.length) {
    return {
      files: generatedSources(project),
      fromFolder: false,
      note: `${folderLabel(root)} could not be read (${read.error ?? "it is empty"}), so this preview is running the generated export.`,
    };
  }

  // The page has to carry the ids, so the copy that runs is the instrumented one. This is the only
  // place the ids exist: the folder keeps its own bytes, and nothing that leaves the app has them.
  const marked = await instrumentSources(read.files);
  if (!marked.ok) {
    return { files: generatedSources(project), fromFolder: false, note: `${folderLabel(root)} could not be prepared for editing (${marked.message}), so this preview is running the generated export.` };
  }
  return { files: marked.files, fromFolder: true };
}
