import type { ForgeNode, ForgeProject } from "@/lib/ast/types";

/**
 * The one write path for a change to the selected blocks.
 *
 * The editor keeps the document in two places on purpose: React state, which is what the screen
 * draws, and a ref holding the tree the last commit wrote. A handler that edits the selection can
 * be older than the tree it is editing - the properties panel redraws when the selection changes,
 * not when the document does, so its callbacks were made against the document as it stood when the
 * block was picked. Reading state there wrote that older tree back, and every change except the
 * most recent one disappeared: type a heading's text, then change its fill, and the words came back.
 *
 * So an edit is applied to the tree it is handed, and the editor hands it the live one.
 */

export function editSelection(
  projects: ForgeProject[],
  projectId: string,
  ids: string[],
  mutate: (project: ForgeProject, nodeId: string) => ForgeNode,
): ForgeProject[] {
  return projects.map((project) => {
    if (project.id !== projectId) return project;
    let ast = project.ast;
    for (const id of ids) ast = mutate({ ...project, ast }, id);
    // Nothing matched: the same project object comes back, so React can skip the redraw.
    return ast === project.ast ? project : { ...project, ast };
  });
}
