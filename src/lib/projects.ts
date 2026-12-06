import type { ForgeProject } from "@/lib/ast/types";
import { DEFAULT_THEME } from "@/lib/ast/theme";

/**
 * Project identity. A project id is what a save lands on, so it has to be unique for real:
 * two projects sharing one id means a save can silently write the wrong document, and there is
 * no way for the person to notice until the work is gone.
 */

let counter = 0;

/** A fresh id that is guaranteed not to collide with the ids already in use. */
export function newProjectId(existing: Iterable<string>): string {
  const taken = new Set(existing);
  for (;;) {
    counter += 1;
    const random =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID().replace(/-/g, "").slice(0, 10)
        : Math.random().toString(36).slice(2, 12);
    const id = `proj_${random}${counter.toString(36)}`;
    if (!taken.has(id)) return id;
  }
}

export type Rename = { from: string; to: string; name: string };

/**
 * Repair duplicate ids in a stored list without touching a single node of anyone's work: the first
 * project keeps the id, every later one gets a fresh id of its own. The list order and the project
 * contents are untouched, so nothing is merged, dropped or reordered.
 */
export function dedupeProjectIds(projects: ForgeProject[]): { projects: ForgeProject[]; renamed: Rename[] } {
  const seen = new Set<string>();
  const renamed: Rename[] = [];
  const out: ForgeProject[] = [];
  for (const project of projects) {
    if (!project || !project.id || seen.has(project.id)) {
      const fresh = newProjectId(seen);
      renamed.push({ from: project?.id ?? "(missing)", to: fresh, name: project?.name ?? "(unnamed)" });
      out.push({ ...project, id: fresh });
      seen.add(fresh);
      continue;
    }
    seen.add(project.id);
    out.push(project);
  }
  return { projects: out, renamed };
}

/** Point the open/active ids at the ids that exist after a repair. */
export function remapIds(ids: string[], renamed: Rename[]): string[] {
  if (!renamed.length) return ids;
  const map = new Map(renamed.map((r) => [r.from, r.to]));
  const used = new Set<string>();
  const out: string[] = [];
  for (const id of ids) {
    // Only the first holder of a duplicated id is remapped; the rest already point at their own.
    const next = map.get(id) && !used.has(id) ? id : id;
    if (!used.has(next)) {
      used.add(next);
      out.push(next);
    }
  }
  return out;
}

/**
 * The stand-in a shell reads when there is no project yet.
 *
 * A first run has no projects, and the editor's props are built from one. This is that prop: an
 * empty page with a name, never added to the library, never counted, never saved. Any component that
 * reads `activeProject` can take it and draw an empty state instead of crashing.
 */
export const NO_PROJECT: ForgeProject = {
  id: "no_project",
  name: "",
  ast: {
    id: "no_project_page",
    type: "Page",
    name: "Page",
    props: { view: "home", view0: "home" },
    style: { width: "100%", minHeight: "100vh", display: "flex", flexDirection: "column" },
    children: [],
  },
  theme: DEFAULT_THEME,
};
