import { addMember, createProject, getProject, hydrate, listMembers, newId, type ApiProject } from "./store";
import { countNodes } from "@/lib/ast/ops";
import type { ForgeNode } from "@/lib/ast/types";

/**
 * What an agent's connection is allowed to manage, and how it lists it.
 *
 * The person's Projects panel is a list they own: their projects, a trash they can restore from.
 * An agent connection has the same account, which is the workspace the editor attached the project
 * to when it minted the key. A project that belongs to no workspace is its own account of one, so
 * the tools still answer instead of refusing.
 */
export const accountOf = (p: ApiProject): string => (p.kind === "workspace" ? p.id : (p.ws ?? ""));

export type AccountRow = { projectId: string; name: string; rev: number; nodes: number; updatedAt: string; trashed: boolean; deletedAt?: string };

/** Every project in this connection's account, newest first. Trashed ones included when asked. */
export async function accountProjects(p: ApiProject, opts: { trash?: boolean } = {}): Promise<AccountRow[]> {
  const acct = accountOf(p);
  const ids = acct ? await listMembers(acct) : [];
  if (!ids.length && p.kind !== "workspace") ids.push(p.id);
  const rows: AccountRow[] = [];
  for (const id of ids) {
    await hydrate(id);
    const t = getProject(id);
    if (!t || t.kind === "workspace") continue;
    if (opts.trash ? !t.trashedAt : !!t.trashedAt) continue;
    rows.push({
      projectId: t.id,
      name: t.name,
      rev: t.rev,
      nodes: countNodes(t.ast),
      updatedAt: t.updatedAt,
      trashed: !!t.trashedAt,
      ...(t.trashedAt ? { deletedAt: t.trashedAt } : {}),
    });
  }
  return rows.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

/** Copy a project's tree into a new project in the same account, the editor's Duplicate. */
export async function duplicateProject(p: ApiProject, name?: string, owner?: string): Promise<{ project: ApiProject; key: string }> {
  const tree = structuredClone(p.ast) as ForgeNode;
  const label = (name?.trim() || `${p.name} copy`).slice(0, 80);
  const { project, key } = await createProject(newId("p"), label, tree, owner);
  const acct = accountOf(p);
  if (acct && acct !== project.id) addMember(acct, project.id);
  return { project, key };
}
