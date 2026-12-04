import type { ForgeProject } from "@/lib/ast/types";
import { generateProjectFiles } from "./react";

/** Export files for an unchanged project object are computed once, so the export dialog opens instantly. */
const cache = new WeakMap<ForgeProject, ReturnType<typeof generateProjectFiles>>();

export function getExportFiles(project: ForgeProject) {
  let files = cache.get(project);
  if (!files) {
    files = generateProjectFiles(project);
    cache.set(project, files);
  }
  return files;
}
