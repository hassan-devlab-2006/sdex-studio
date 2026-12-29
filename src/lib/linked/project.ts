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
import { instrumentFile, mergeIds } from "./instrument";
import { applyNodeEdit, type NodeEdit } from "./transform";
import { writeAtomic } from "./atomic";
import type { IdMap } from "./ids";

export type BindResult =
  | {
      ok: true;
      project: ForgeProject;
      sources: LinkedSource[];
      skipped: { path: string; reason: string }[];
      /** Every element of the folder, by the id its DOM carries. */
      ids: IdMap;
    }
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

  /**
   * Every element gets an id, and the id is written into the file so the rendered DOM carries it: that
   * is what turns a click on the canvas into a file and a node. The pass is recast, so the rest of each
   * file - comments, quotes, indentation - comes back exactly as it was; a file whose ids are already
   * right is left untouched on disk.
   */
  const ids: IdMap[] = [];
  const written: LinkedSource[] = [];
  for (const file of files) {
    if (!/\.(tsx|jsx)$/i.test(file.path)) {
      written.push(file);
      continue;
    }
    const instrumented = await instrumentFile(file.path, file.text);
    ids.push(instrumented.ids);
    if (instrumented.source !== file.text) {
      const outcome = await writeAtomic(`${root}/${file.path}`, instrumented.source);
      if (!outcome.ok) return { ok: false, message: `Could not mark ${file.path}: ${outcome.error}` };
      written.push({ path: file.path, text: instrumented.source });
    } else {
      written.push(file);
    }
  }

  return {
    ok: true,
    project: { id: options.id, name, ast: converted.ast, folderPath: root },
    sources: written,
    skipped,
    ids: mergeIds(ids),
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
/**
 * One design edit, written to the node it came from.
 *
 * The id says which element, the file follows from the id map, and recast changes that one node and
 * reprints the file with everything else untouched. This is the path a canvas edit takes when the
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
  const result = await applyNodeEdit(source, id, edit);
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
