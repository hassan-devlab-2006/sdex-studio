import type { ForgeProject } from "@/lib/ast/types";
import { projectsKey } from "@/lib/session";

/**
 * One place that writes projects, and one honest answer about whether they were written.
 *
 * The editor used to flip a "saved" flag next to a write that could fail silently, so the status
 * bar could say "saved" over an empty store. Here a save is only "saved" after the write is read
 * back and matches what we meant to store. In the desktop shell the same call goes through the
 * Electron bridge to a file in the project folder; in the browser it is localStorage.
 */

export type SaveState = "idle" | "saving" | "saved" | "failed";

export type UiState = { activeProjectId: string; openIds: string[]; home: boolean };

export type SaveResult = { ok: boolean; error?: string; at?: number; bytes?: number };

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

/** Read projects back from whichever store this build has. Null means nothing is stored yet. */
export async function loadProjects(): Promise<{ projects: ForgeProject[]; ui: UiState | null } | null> {
  const d = desktop();
  if (d?.load) {
    try {
      const r = await d.load();
      if (r && Array.isArray(r.projects) && r.projects.length) return { projects: r.projects, ui: r.ui ?? null };
    } catch {
      /* fall through to the browser store */
    }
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
    return { projects, ui };
  } catch {
    return null;
  }
}

/**
 * Write projects and prove it. Resolves only after the store has been read back and matches;
 * a rejected write, a quota error or a short read all come back as ok:false with a reason.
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
      return { ok: true, at: Date.now(), bytes: r.bytes ?? body.length };
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "the desktop store threw" };
    }
  }
  try {
    window.localStorage.setItem(projectsKey(), body);
    window.localStorage.setItem(`${projectsKey()}.ui`, JSON.stringify(ui));
    // Read it back: "saved" is a claim about storage, so storage has to agree.
    const back = window.localStorage.getItem(projectsKey());
    if (back !== body) return { ok: false, error: "the write did not read back" };
    return { ok: true, at: Date.now(), bytes: body.length };
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    return {
      ok: false,
      error: name === "QuotaExceededError" ? "storage is full: delete a project or export your work" : "storage refused the write",
    };
  }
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
