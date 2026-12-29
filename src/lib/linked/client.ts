/**
 * The renderer's half of linking: ask the shell for a folder, hand its files to the app, get a project back.
 *
 * Two hops, both narrow. The shell reads the files because only it may touch the person's disk; the app
 * converts them because that needs the same parser an import uses. Nothing here holds a file handle or
 * writes anything - linking is a read, and the folder is left exactly as it was found.
 */

import type { ForgeProject } from "@/lib/ast/types";
import type { IdMap } from "./ids";
import type { NodeEdit } from "./transform";

export type LinkedSources = { path: string; text: string }[];

type BindPayload = {
  ok?: boolean;
  message?: string;
  project?: ForgeProject;
  ids?: [string, { file: string; nodePath: string }][];
  skipped?: { path: string; reason: string }[];
};

export type LinkResult =
  | { ok: true; project: ForgeProject; ids: IdMap; skipped: { path: string; reason: string }[] }
  | { ok: false; message: string };

export async function bindFolder(projectId: string, root: string, files: LinkedSources): Promise<LinkResult> {
  let response: Response;
  try {
    response = await fetch("/api/v1/linked", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: projectId, root, files }),
    });
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The folder could not be linked." };
  }
  const body = (await response.json().catch(() => ({}))) as BindPayload;
  if (!response.ok || body.ok !== true || !body.project) {
    return { ok: false, message: body.message ?? `The folder could not be linked (${response.status}).` };
  }
  const ids: IdMap = new Map(body.ids ?? []);
  return { ok: true, project: body.project, ids, skipped: body.skipped ?? [] };
}

export type EditResult = { ok: true; changed: boolean; source: string } | { ok: false; message: string };

/**
 * Apply one edit to the text of one file, on the app's side of the fence.
 *
 * The text comes from the shell and goes back to it: this call only says what the new text is. If the
 * edit cannot be made without damaging something the person wrote, it says so and nothing is returned
 * to write - a refusal the caller shows, never a silent no-op.
 */
export async function applyLinkedEdit(
  file: string,
  id: string,
  nodePath: string | undefined,
  edit: NodeEdit,
  source: string,
): Promise<EditResult> {
  let response: Response;
  try {
    response = await fetch("/api/v1/linked", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "edit", file, id, nodePath, edit, source }),
    });
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The edit could not be applied." };
  }
  const body = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string; changed?: boolean; source?: string };
  if (!response.ok || body.ok !== true || typeof body.source !== "string") {
    return { ok: false, message: body.message ?? `The edit could not be applied (${response.status}).` };
  }
  return { ok: true, changed: body.changed === true, source: body.source };
}

export type InstrumentedSources = { ok: true; files: { path: string; content: string }[]; ids: IdMap } | { ok: false; message: string };

/** Mark every element of a folder's sources with the id of the node that drew it, for the preview. */
export async function instrumentSources(files: LinkedSources): Promise<InstrumentedSources> {
  let response: Response;
  try {
    response = await fetch("/api/v1/linked", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "instrument", files }),
    });
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The preview source could not be prepared." };
  }
  const body = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string; files?: { path: string; content: string }[]; ids?: [string, { file: string; nodePath: string }][] };
  if (!response.ok || body.ok !== true || !Array.isArray(body.files)) {
    return { ok: false, message: body.message ?? `The preview source could not be prepared (${response.status}).` };
  }
  return { ok: true, files: body.files, ids: new Map(body.ids ?? []) };
}

/** Check a whole-file restore before the shell writes it: path, size and that it still parses. */
export async function validateRestore(file: string, source: string): Promise<{ ok: true } | { ok: false; message: string }> {
  let response: Response;
  try {
    response = await fetch("/api/v1/linked", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: "restore", file, source }),
    });
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "The change could not be checked." };
  }
  const body = (await response.json().catch(() => ({}))) as { ok?: boolean; message?: string };
  if (!response.ok || body.ok !== true) return { ok: false, message: body.message ?? `The change could not be checked (${response.status}).` };
  return { ok: true };
}
