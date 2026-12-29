/**
 * Turning a folder's sources into a project, without touching the folder.
 *
 * Reading the files is the shell's job - it is the only part that needs a filesystem handle - so this
 * module starts once the text is in hand. That keeps the whole conversion usable from the renderer,
 * and it keeps one rule easy to hold: binding a folder never writes to it. The ids that let a click
 * find a node are derived from each file's text and live in memory and in the preview's copy, so a
 * person's repository does not gain a line because they opened it here.
 */

import { convertImportedProject } from "@/lib/import/canvasProject";
import type { ForgeProject } from "@/lib/ast/types";
import type { LinkedSource } from "./folder";
import { instrumentFile, mergeIds } from "./instrument";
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

const JSX = /\.(tsx|jsx)$/i;

/** The folder's name, as the label a person recognises: the last segment of the path. */
export function folderName(root: string): string {
  return root.split(/[\\/]/).filter(Boolean).pop() ?? root;
}

export async function bindFromSources(
  root: string,
  sources: LinkedSource[],
  options: { id: string; name?: string; skipped?: { path: string; reason: string }[] },
): Promise<BindResult> {
  if (!sources.length) return { ok: false, message: "That folder has no readable code or styles in it." };
  const name = options.name?.trim() || folderName(root) || "Linked project";
  const converted = convertImportedProject(
    name,
    sources.map((source) => ({ path: source.path, text: source.text })),
    { session: "linked", dir: root, availableFiles: sources.map((source) => source.path) },
  );
  if (!converted.ok) return { ok: false, message: converted.message };

  // The ids are computed from the text, in memory: the same element in the same place hashes to the
  // same id every time the folder is read, so the canvas keeps its selection across a reload.
  const ids: IdMap[] = [];
  for (const source of sources) {
    if (!JSX.test(source.path)) continue;
    const instrumented = await instrumentFile(source.path, source.text);
    ids.push(instrumented.ids);
  }

  return {
    ok: true,
    project: { id: options.id, name, ast: converted.ast, folderPath: root },
    sources,
    skipped: options.skipped ?? [],
    ids: mergeIds(ids),
  };
}
