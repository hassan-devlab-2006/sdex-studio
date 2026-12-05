/**
 * Shared-store ceilings.
 *
 * Creating a project or a workspace needs no credential (that is the point: a fresh agent
 * must be able to start). The store behind it is one shared record set with a hard cap, so
 * without a budget one anonymous caller can fill it and every later create fails for
 * everyone, permanently, because nothing is ever purged. These helpers keep that from
 * happening: a global create budget in guard.ts, and pruning of records that were created
 * and never touched again.
 */

// The store is one shared file, so its cap is a ceiling on everyone. Raised from 500 with headroom;
// the real protection is the per-client creation quota in store.ts and the hourly budgets in guard.ts.
export const MAX_PROJECTS = Math.max(100, Number(process.env.MAX_PROJECTS ?? 1000));

/** A record created and never read or written is an abandoned create call. */
export const IDLE_PROJECT_MS = 24 * 60 * 60 * 1000;

export type StoredRecord = {
  rev?: number;
  ws?: string;
  lastUsed?: string;
  createdAt?: string;
  trashedAt?: string;
  kind?: "workspace";
};

/**
 * True for a standalone project that was created and then never written, read or attached.
 * A project in a workspace, a trashed one, or one with any write (rev > 1) is never idle:
 * it holds something a person can still want.
 */
export function isIdleProject(p: StoredRecord, now: number = Date.now()): boolean {
  if (p.kind === "workspace") return false;
  if (p.ws || p.trashedAt || p.lastUsed) return false;
  if ((p.rev ?? 1) > 1) return false;
  const created = Date.parse(p.createdAt ?? "");
  if (!Number.isFinite(created)) return false;
  return now - created > IDLE_PROJECT_MS;
}

/** Ids of idle records, oldest first, so a create can reclaim room instead of failing. */
export function idleProjectIds<T extends StoredRecord>(projects: Record<string, T>, now: number = Date.now()): string[] {
  return Object.keys(projects)
    .filter((id) => isIdleProject(projects[id], now))
    .sort((a, b) => Date.parse(projects[a].createdAt ?? "") - Date.parse(projects[b].createdAt ?? ""));
}
