import type { ForgeProject } from "@/lib/ast/types";
import { projectsKey } from "@/lib/session";

/**
 * One place that writes projects, and one honest answer about whether they were written.
 *
 * The editor used to flip a "saved" flag next to a write that could fail silently, so the status
 * bar could say "saved" over an empty store. Here a save is only "saved" after the store agrees:
 * in the desktop shell the same call goes through the Electron bridge to a file in the project
 * folder, in the browser it goes to the server record and only then to the local cache.
 *
 * Server record: the person's work lives on the server under an anonymous session id, so a reload
 * on the same browser, or the same browser on another day, finds the same work. The browser keeps
 * a cache, never the only copy. If the server cannot be reached the save reports failure and the
 * status bar says so plainly instead of quietly keeping the change in the browser.
 *
 * Claiming: the session id is the handle. A key can adopt an existing session later (the record
 * stays where it is, only its owner changes). See docs/persistence.md.
 */

export type SaveState = "idle" | "saving" | "saved" | "failed";

export type UiState = { activeProjectId: string; openIds: string[]; home: boolean };

export type SaveWhere = "server" | "cache" | "file";

export type SaveResult = { ok: boolean; error?: string; at?: number; bytes?: number; where?: SaveWhere; conflict?: boolean };

/**
 * The revision this browser last saw from the server. Every save sends it, and the server refuses
 * a write built on an older one, so a stale tab can never silently replace newer work.
 */
let knownRev: number | null = null;
export function serverRev(): number | null {
  return knownRev;
}

export type VersionMeta = { id: string; projectId: string; name: string; at: number };

/** One plain sentence per failure the shell can report, so the status bar never just says "failed". */
export function messageFor(code: string | undefined, fallback?: string): string {
  switch (code) {
    case "DISK_FULL":
      return "there is no room left on the disk: free some space, or save the project somewhere else";
    case "FILE_BUSY":
      return "another program is holding the project file: close it, then save again";
    case "PERMISSION_DENIED":
      return "this folder cannot be written to: choose another project folder";
    case "REVISION_CONFLICT":
      return "this project was changed in another window: reload it before saving";
    case "INVALID_PROJECT":
      return "the project could not be read: its file looks damaged";
    default:
      return fallback ?? "the save did not complete";
  }
}

type DesktopStore = {
  save?: (payload: { projects: ForgeProject[]; ui: UiState }) => Promise<{ ok: boolean; error?: string; bytes?: number }>;
  load?: () => Promise<{ projects: ForgeProject[]; ui: UiState | null } | null>;
};

function desktop(): DesktopStore | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as unknown as { forgeDesktop?: { store?: DesktopStore } }).forgeDesktop?.store;
}

const SESSION_SUFFIX = ".session";
const SESSION_PATTERN = /^c_[A-Za-z0-9_-]{8,40}$/;

/**
 * The anonymous session id this browser saves under. Created on first use and kept in the browser,
 * because it is the only handle the server record has. Not a login: nothing is asked of the person.
 */
export function sessionId(): string {
  if (typeof window === "undefined") return "";
  const key = `${projectsKey()}${SESSION_SUFFIX}`;
  try {
    const existing = window.localStorage.getItem(key);
    if (existing && SESSION_PATTERN.test(existing)) return existing;
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    const id = `c_${Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 22)}`;
    window.localStorage.setItem(key, id);
    return id;
  } catch {
    return "";
  }
}

type ServerSession = {
  id: string;
  projects: ForgeProject[];
  ui: UiState | null;
  rev: number;
  updatedAt: string;
  versions: VersionMeta[];
};

async function readServer(): Promise<ServerSession | null> {
  const id = sessionId();
  if (!id) return null;
  try {
    const r = await fetch(`/api/v1/sync?session=${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!r.ok) return null;
    const body = (await r.json()) as { session?: ServerSession; none?: boolean };
    return body.session ?? null;
  } catch {
    return null;
  }
}

function cacheProjects(projects: ForgeProject[], ui: UiState): { ok: boolean; error?: string } {
  const body = JSON.stringify(projects);
  try {
    window.localStorage.setItem(projectsKey(), body);
    window.localStorage.setItem(`${projectsKey()}.ui`, JSON.stringify(ui));
    if (window.localStorage.getItem(projectsKey()) !== body) return { ok: false, error: "the browser cache did not read back" };
    return { ok: true };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    return { ok: false, error: name === "QuotaExceededError" ? "the browser cache is full" : "the browser cache refused the write" };
  }
}

/** Read projects back from whichever store this build has. Null means nothing is stored yet. */
export async function loadProjects(): Promise<{ projects: ForgeProject[]; ui: UiState | null; versions: VersionMeta[]; where: SaveWhere } | null> {
  const d = desktop();
  if (d?.load) {
    try {
      const r = await d.load();
      if (r && Array.isArray(r.projects) && r.projects.length) return { projects: r.projects, ui: r.ui ?? null, versions: [], where: "file" };
    } catch {
      /* fall through to the browser store */
    }
  }
  // The server record wins: the browser cache is only ever a copy of it.
  const server = await readServer();
  if (server) knownRev = server.rev;
  if (server && Array.isArray(server.projects) && server.projects.length) {
    cacheProjects(server.projects, server.ui ?? { activeProjectId: server.projects[0].id, openIds: [server.projects[0].id], home: false });
    return { projects: server.projects, ui: server.ui, versions: server.versions ?? [], where: "server" };
  }
  try {
    const raw = window.localStorage.getItem(projectsKey());
    if (!raw) return null;
    const projects = JSON.parse(raw) as ForgeProject[];
    if (!Array.isArray(projects) || !projects.length) return null;
    let ui: UiState | null = null;
    try {
      ui = JSON.parse(window.localStorage.getItem(`${projectsKey()}.ui`) ?? "null") as UiState | null;
    } catch {
      ui = null;
    }
    return { projects, ui, versions: [], where: "cache" };
  } catch {
    return null;
  }
}

type SaveOutcome = { ok: boolean; error?: string; rev?: number; updatedAt?: string; versions?: VersionMeta[]; conflict?: boolean };

async function writeServer(projects: ForgeProject[], ui: UiState, version?: { projectId: string; name: string; ast: unknown }): Promise<SaveOutcome> {
  const id = sessionId();
  if (!id) return { ok: false, error: "this browser could not make a session id" };
  try {
    const r = await fetch("/api/v1/sync", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ session: id, projects, ui, version, rev: knownRev }),
    });
    const body = (await r.json().catch(() => ({}))) as { error?: string; rev?: number; updatedAt?: string; versions?: VersionMeta[]; currentRev?: number };
    if (r.status === 409) {
      // Someone else's save got there first. Say so; never write over it.
      if (typeof body.currentRev === "number") knownRev = body.currentRev;
      return { ok: false, conflict: true, error: "this work was changed in another tab or window: reload to see that version" };
    }
    if (!r.ok) return { ok: false, error: body.error ?? `the server answered ${r.status}` };
    if (typeof body.rev === "number") knownRev = body.rev;
    return { ok: true, rev: body.rev, updatedAt: body.updatedAt, versions: body.versions };
  } catch {
    return { ok: false, error: "the server could not be reached" };
  }
}

/**
 * Write projects and prove it. Resolves only after the store has the work:
 * the desktop file and the server record are the truth, the browser cache is written behind them.
 */
export async function saveProjects(projects: ForgeProject[], ui: UiState): Promise<SaveResult> {
  const body = JSON.stringify(projects);
  const d = desktop();
  if (d?.save) {
    try {
      const r = await d.save({ projects, ui });
      if (!r?.ok) return { ok: false, error: messageFor((r as { code?: string })?.code, r?.error) };
      const back = d.load ? await d.load() : null;
      if (!back || !Array.isArray(back.projects) || back.projects.length !== projects.length) {
        return { ok: false, error: "the file was written but did not read back" };
      }
      return { ok: true, at: Date.now(), bytes: r.bytes ?? body.length, where: "file" };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "the desktop store threw" };
    }
  }

  const server = await writeServer(projects, ui);
  if (!server.ok) {
    // Honest failure: the cache may hold it, but the work is not on the server, so it is not saved.
    const cached = cacheProjects(projects, ui);
    if (server.conflict) return { ok: false, conflict: true, error: server.error };
    return { ok: false, error: cached.ok ? `not on the server: ${server.error ?? "the save did not complete"}` : `not saved anywhere: ${server.error ?? "the server did not answer"}` };
  }
  cacheProjects(projects, ui);
  return { ok: true, at: Date.now(), bytes: body.length, where: "server" };
}

/** Take a version of one project. It lands in the same server record, so it survives a reload. */
export async function saveVersion(projects: ForgeProject[], ui: UiState, projectId: string, name: string): Promise<{ ok: boolean; error?: string; versions?: VersionMeta[] }> {
  const project = projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: "that project is not open" };
  const r = await writeServer(projects, ui, { projectId, name, ast: project.ast });
  return { ok: r.ok, error: r.error, versions: r.versions };
}

/** The cheap check: has the record moved since this browser last saw it? */
export async function sessionMeta(): Promise<{ rev: number; updatedAt: string; claimedBy?: string | null; projects: { id: string; name: string }[] } | null> {
  const id = sessionId();
  if (!id) return null;
  try {
    const r = await fetch(`/api/v1/sync?session=${encodeURIComponent(id)}&meta=1`, { cache: "no-store" });
    if (!r.ok) return null;
    const body = (await r.json()) as { session?: { rev: number; updatedAt: string; claimedBy?: string | null; projects: { id: string; name: string }[] } };
    return body.session ?? null;
  } catch {
    return null;
  }
}

/** Adopt a key for this editor's record: an outside agent can then read and write the same work. */
export async function claimSession(projectId: string, key: string): Promise<{ ok: boolean; error?: string }> {
  const id = sessionId();
  if (!id) return { ok: false, error: "this browser has no session id" };
  try {
    const r = await fetch("/api/v1/sync/claim", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ session: id, projectId, key }) });
    const body = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) return { ok: false, error: body.error ?? `the server answered ${r.status}` };
    return { ok: true };
  } catch {
    return { ok: false, error: "the server could not be reached" };
  }
}

/** The versions the server holds for this session, newest first. */
export async function loadVersions(): Promise<VersionMeta[]> {
  const server = await readServer();
  return server?.versions ?? [];
}

/** Forget everything this build has stored. Used by Reset, never by a normal save. */
export function clearStoredProjects(): boolean {
  try {
    window.localStorage.removeItem(projectsKey());
    window.localStorage.removeItem(`${projectsKey()}.ui`);
    return true;
  } catch {
    return false;
  }
}
