import type { ForgeProject } from "@/lib/ast/types";
import { getSessionId } from "@/lib/session";

/** Browser-side trash: a deleted project is kept here in full until restored. Nothing is ever purged automatically. */
export type TrashItem = { project: ForgeProject; deletedAt: string };
const tk = () => `forge.${getSessionId()}.trash.v1`;
const wk = () => `forge.${getSessionId()}.workspace.v1`;
export function loadTrash(): TrashItem[] {
  try { const v = JSON.parse(window.localStorage.getItem(tk()) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
export function saveTrash(list: TrashItem[]) { try { window.localStorage.setItem(tk(), JSON.stringify(list)); } catch { /* storage full */ } }
export type Workspace = { id: string; key: string };
export function loadWorkspace(): Workspace | null {
  try { const v = JSON.parse(window.localStorage.getItem(wk()) ?? "null"); return v && v.id && v.key ? v : null; } catch { return null; }
}
export async function ensureWorkspace(): Promise<Workspace> {
  const have = loadWorkspace(); if (have) return have;
  const r = await fetch("/api/v1/workspaces", { method: "POST" });
  if (!r.ok) throw new Error("could not create workspace");
  const j = await r.json();
  const w = { id: j.id, key: j.key };
  window.localStorage.setItem(wk(), JSON.stringify(w));
  return w;
}
const auth = (w: Workspace) => ({ authorization: `Bearer ${w.key}` });
export async function serverTrash(w: Workspace): Promise<{ id: string; name: string; deletedAt: string }[]> {
  const r = await fetch(`/api/v1/workspaces/${w.id}/trash`, { headers: auth(w) });
  return r.ok ? (await r.json()).trash ?? [] : [];
}
export async function serverRestore(w: Workspace, pid: string): Promise<boolean> {
  const r = await fetch(`/api/v1/workspaces/${w.id}/projects/${pid}`, { method: "POST", headers: auth(w) });
  return r.ok;
}
