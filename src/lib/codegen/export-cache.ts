import type { ForgeProject } from "@/lib/ast/types";
import { stripSdexIds } from "@/lib/linked/ids";
import { generateProjectFiles } from "./react";

/** Export files for an unchanged project object are computed once, so the export dialog opens instantly. */
const cache = new WeakMap<ForgeProject, ReturnType<typeof generateProjectFiles>>();

/**
 * Every export leaves from here - the export dialog, the zip, the code panel's copy and download, and
 * the write back to a linked folder - so this is the one place the canvas ids are taken out. They are
 * an editing aid for the running app, not part of anyone's source, and an exported file that carried
 * them would leak the studio's bookkeeping into a project the person then ships.
 *
 * Stripping happens before the cache is written, so a cached entry is already clean and no later
 * caller can hold a stale copy that still has ids in it.
 */
export function getExportFiles(project: ForgeProject) {
  let files = cache.get(project);
  if (!files) {
    files = generateProjectFiles(project).map((file) => ({ ...file, content: stripSdexIds(file.content) }));
    cache.set(project, files);
  }
  return files;
}
