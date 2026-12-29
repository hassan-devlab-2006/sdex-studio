/**
 * Binding a project to a folder, and keeping the two in step.
 *
 * Binding reads the folder once and converts it to the editor's tree, exactly the way an import does -
 * the difference is what happens next. An imported project keeps the code it read; a linked one keeps
 * the path, and every design edit is written back to the file that edit touched.
 *
 * Reading the folder is the only part that needs a filesystem handle, so the conversion itself lives in
 * ./bind and this module is the shell-facing half: read, delegate, and write back.
 */

import { getExportFiles } from "@/lib/codegen/export-cache";
import type { ForgeProject } from "@/lib/ast/types";
import { readLinkedFolder, writeChangedFiles, type WriteOutcome } from "./folder";
import { bindFromSources, type BindResult } from "./bind";
import { applyNodeEdit, type NodeEdit } from "./transform";
import { writeAtomic } from "./atomic";
import type { IdMap } from "./ids";

export type { BindResult } from "./bind";

/**
 * Read a folder into a project that remembers where it came from. Nothing is stored except the path:
 * the tree is derived from the files, so the folder stays the truth, and nothing is written to it -
 * the ids that tie a rendered element to a node are derived in memory, not stamped into someone's
 * repository.
 */
export async function bindFolderToProject(root: string, options: { id: string; name?: string }): Promise<BindResult> {
  const { files, skipped } = await readLinkedFolder(root);
  return bindFromSources(root, files, { ...options, skipped });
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
/**
 * One design edit, written to the node it came from.
 *
 * The id says which element, the file follows from the id map, and that one span of the original text
 * is spliced while everything else stays byte for byte. This is the path a canvas edit takes when the
 * project is linked; the export-and-diff path below stays for the files a linked folder does not own.
 */
export async function writeNodeEdit(
  project: ForgeProject,
  ids: IdMap,
  id: string,
  edit: NodeEdit,
  readFile: (path: string) => Promise<string>,
): Promise<{ ok: true; file: string; source: string; changed: boolean } | { ok: false; message: string }> {
  if (!project.folderPath) return { ok: false, message: "This project is not linked to a folder." };
  const ref = ids.get(id);
  if (!ref) return { ok: false, message: "That element is not in the linked folder any more." };
  const target = `${project.folderPath}/${ref.file}`;
  let source: string;
  try {
    source = await readFile(target);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : `${ref.file} could not be read` };
  }
  // The id is looked up in the file when it is there, and by the node's position when it is not: a
  // linked folder is the person's own source, so it usually carries no ids at all.
  const result = await applyNodeEdit(source, id, edit, ref.nodePath);
  if (!result.ok) return { ok: false, message: result.message };
  if (!result.changed) return { ok: true, file: ref.file, source, changed: false };
  const written = await writeAtomic(target, result.source);
  if (!written.ok) return { ok: false, message: written.error };
  return { ok: true, file: ref.file, source: result.source, changed: true };
}

export async function writeDesignToFolder(project: ForgeProject, onDisk: Map<string, string>): Promise<WriteOutcome> {
  if (!project.folderPath) return { written: [], backedUp: [], failed: [] };
  const generated = getExportFiles(project).map((file) => ({ path: file.path, content: file.content }));
  return writeChangedFiles(project.folderPath, generated, onDisk);
}
