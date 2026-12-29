/**
 * A click inside the running preview, turned into a file and a node.
 *
 * The preview is a separate document - a real dev server, in another origin - so the only thing that
 * can cross back is a message. It carries one id and nothing else: no coordinates, no DOM path, no
 * source text. That id was derived from a file and a position, so a click resolves to exactly one node
 * and cannot be fooled by two elements that look alike.
 *
 * Everything arriving here is treated as untrusted. A page the person is building can post whatever it
 * likes to the window that embeds it, so the shape is checked, the origin is checked by the caller, and
 * an id that is not in the map is a refusal with a reason - never a guess at the nearest element.
 */

import type { IdMap, SourceNodeRef } from "./ids";

export const SDEX_CLICK_TYPE = "sdex-node-click";
const MAX_ID_LENGTH = 80;

export type ClickMessage = { type: typeof SDEX_CLICK_TYPE; id: string | null };

export type ClickResult =
  | { ok: true; id: string; ref: SourceNodeRef }
  | { ok: false; message: string };

export function isSdexClick(data: unknown): data is ClickMessage {
  if (!data || typeof data !== "object") return false;
  const candidate = data as { type?: unknown; id?: unknown };
  if (candidate.type !== SDEX_CLICK_TYPE) return false;
  if (candidate.id === null || candidate.id === undefined) return true;
  return typeof candidate.id === "string" && candidate.id.length <= MAX_ID_LENGTH;
}

/**
 * Resolve a click to the node that drew it.
 *
 * Three things can go wrong, and each has its own sentence because each has its own fix: nothing was
 * clicked that the app knows about, the project is not linked to a folder, or the element is no longer
 * in the file. None of them is a reason to write something approximate.
 */
export function resolveClick(ids: IdMap | undefined, id: string | null): ClickResult {
  if (!ids) {
    return { ok: false, message: "This project is not linked to a folder, so there is no source to write to." };
  }
  if (!id) {
    return { ok: false, message: "That element carries no source id, so there is nothing to edit. Only elements rendered from a linked file can be edited this way." };
  }
  const ref = ids.get(id);
  if (!ref) {
    return { ok: false, message: "That element is not in the linked folder any more. Re-read the folder and try again." };
  }
  return { ok: true, id, ref };
}
