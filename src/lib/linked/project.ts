/**
 * Binding a project to a folder, and keeping the two in step.
 *
 * Binding reads the folder once and converts it to the editor's tree, exactly the way an import does -
 * the difference is what happens next. An imported project keeps the code it read; a linked one keeps
 * the path, and every design edit is written back to the files that edit touched.
 */

import { convertImportedProject } from "@/lib/import/canvasProject";
import { getExportFiles } from "@/lib/codegen/export-cache";
import type { ForgeProject } from "@/lib/ast/types";
import { readLinkedFolder, writeChangedFiles, type LinkedSource, type WriteOutcome } from "./folder";

export type BindResult =
  | { ok: true; project: ForgeProject; sources: LinkedSource[]; skipped: { path: string; reason: string }[] }
  | { ok: false; message: string };

/**
 * Read a folder into a project that remembers where it came from. Nothing is stored except the path:
 * the tree is derived from the files, so the folder stays the truth.
 */
export async function bindFolderToProject(root: string, options: { id: string; name?: string }): Promise<BindResult> {
  const { files, skipped } = await readLinkedFolder(root);
  if (!files.length) return { ok: false, message: "That folder has no readable code or styles in it." };
  const name = options.name?.trim() || root.split(/[\\/]/).filter(Boolean).pop() || "Linked project";
  const converted = convertImportedProject(
    name,
    files.map((file) => ({ path: file.path, text: file.text })),
    { session: "linked", dir: root, availableFiles: files.map((file) => file.path) },
  );
  if (!converted.ok) return { ok: false, message: converted.message };
  return {
    ok: true,
    project: { id: options.id, name, ast: converted.ast, folderPath: root },
    sources: files,
    skipped,
  };
}

/** Re-read the folder, so an edit made outside the app is what the canvas shows. */
export async function rereadLinkedProject(project: ForgeProject): Promise<BindResult> {
  if (!project.folderPath) return { ok: false, message: "This project is not linked to a folder." };
  return bindFolderToProject(project.folderPath, { id: project.id, name: project.name });
}

/**
 * Write a design edit back to the folder.
 *
 * The editor already knows how to turn a project into files - that is what export does - so the write
 * is the same generation, restricted to the paths the folder actually holds and to the files whose text
 * changed. A failure is reported, not thrown: the canvas keeps the change either way, and the caller
 * marks the project as having work that is not on disk yet.
 */
export async function writeDesignToFolder(project: ForgeProject, onDisk: Map<string, string>): Promise<WriteOutcome> {
  if (!project.folderPath) return { written: [], backedUp: [], failed: [] };
  const generated = getExportFiles(project).map((file) => ({ path: file.path, content: file.content }));
  return writeChangedFiles(project.folderPath, generated, onDisk);
}
