/**
 * The id that ties a rendered element to the line of code that made it.
 *
 * A click on the canvas has to find the source node, and geometry cannot do it: the same component can
 * render twice, and a DOM path says nothing about a file. So every element in a linked folder carries
 * an attribute, and this is where that attribute's value comes from.
 *
 * The id is derived, not random: the file path plus the node's position in it. That is what makes a
 * re-read stable - an untouched node hashes to the same id it had before, so the canvas keeps its
 * selection and its undo history across a reload - while a new node gets an id nobody has used.
 */

export const SDEX_ID_ATTR = "data-sdex-id";

/** A short, stable id. Not a security boundary: it only has to be unique within one linked project. */
export function sdexIdFor(filePath: string, nodePath: string): string {
  const input = `${filePath.replace(/\\/g, "/")}#${nodePath}`;
  // FNV-1a, 32 bits, base 36: short, no dependencies, and the same input always gives the same id.
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `sd_${hash.toString(36)}`;
}

/** Where an id points. One entry per element, rebuilt on every read of the folder. */
export type SourceNodeRef = {
  /** Path relative to the linked folder, forward slashes. */
  file: string;
  /** Position in the file, as "element:index/childIndex..." - stable while the structure holds. */
  nodePath: string;
};

export type IdMap = Map<string, SourceNodeRef>;

/** The ids an instrumented file carries, in document order. */
export function idsInSource(source: string): string[] {
  const found: string[] = [];
  const pattern = new RegExp(`${SDEX_ID_ATTR}="([^"]+)"`, "g");
  for (let match = pattern.exec(source); match; match = pattern.exec(source)) found.push(match[1]!);
  return found;
}

/** A file's text without the ids, for anything that leaves the app. */
export function stripSdexIds(source: string): string {
  return source
    .replace(new RegExp(`\\s${SDEX_ID_ATTR}="[^"]*"`, "g"), "")
    .replace(new RegExp(`${SDEX_ID_ATTR}="[^"]*"\\s?`, "g"), "");
}
