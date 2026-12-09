export const MAX_OPEN_PROJECTS = 8;

export type PromotedProjects = { openIds: string[]; evictedId: string | null };

/** Move a project to the front (most recently used) and report any canvas tile displaced by the limit. */
export function promoteOpenProject(openIds: readonly string[], id: string, limit = MAX_OPEN_PROJECTS): PromotedProjects {
  const ordered = [id, ...openIds.filter((entry) => entry !== id)];
  return { openIds: ordered.slice(0, limit), evictedId: ordered[limit] ?? null };
}

/** Restore a saved open-project order, dropping stale/duplicate ids and retaining the active project. */
export function restoreOpenProjects(
  rawIds: unknown,
  validIds: readonly string[],
  activeId?: string,
  limit = MAX_OPEN_PROJECTS,
): string[] {
  const valid = new Set(validIds);
  const seen = new Set<string>();
  const restored: string[] = [];
  if (Array.isArray(rawIds)) {
    for (const value of rawIds) {
      if (typeof value !== "string" || !valid.has(value) || seen.has(value)) continue;
      seen.add(value);
      restored.push(value);
      if (restored.length >= limit) break;
    }
  }
  if (activeId && valid.has(activeId) && !seen.has(activeId)) restored.unshift(activeId);
  if (!restored.length && validIds[0]) restored.push(validIds[0]);
  return restored.slice(0, limit);
}

/** Close a preview without deleting its project; if the active preview closes, focus the next one. */
export function closeOpenProject(openIds: readonly string[], id: string, activeId: string): { openIds: string[]; activeProjectId: string } {
  const next = openIds.filter((entry) => entry !== id);
  return { openIds: next, activeProjectId: activeId === id ? next[0] ?? "" : activeId };
}
