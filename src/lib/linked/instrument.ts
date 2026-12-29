/**
 * Marking a linked folder's elements with their source id.
 *
 * One pass over each JSX file adds `data-sdex-id` to every element and records where that element sits,
 * so a click on the rendered DOM resolves to a file and a node without a sourcemap or a guess.
 *
 * The attribute is spliced into the original text right after the tag name. Nothing is re-serialised, so
 * every byte the pass did not write - comments, quote style, alignment, blank lines - is the byte that
 * was there before. That is the whole reason the pass is a splice and not a reprint: a linked file is
 * somebody's file, and an instrumented copy of it should look untouched.
 *
 * The parser and the splicer are loaded dynamically so this module can be imported by code that never
 * links a folder, and so a missing install is a clear error at the call site instead of a broken import.
 */

import { sdexIdFor, SDEX_ID_ATTR, type IdMap } from "./ids";
import { elementsIn, idOf, magicString } from "./locate";

export type InstrumentResult = { source: string; ids: IdMap; count: number };

/**
 * Add the id attribute to every element of one file, and record where each id points.
 *
 * The path of an element is its position among JSX elements: `element:0` is the first one in the file.
 * Position, not identity, is what makes the id stable across a re-read - the same element in the same
 * place hashes to the same id. An element that already carries an id keeps it, so instrumenting twice
 * changes nothing the second time.
 */
export async function instrumentFile(filePath: string, source: string): Promise<InstrumentResult> {
  const elements = await elementsIn(source, filePath);
  const Splicer = await magicString();
  const splicer = new Splicer(source);
  const ids: IdMap = new Map();
  let count = 0;

  for (const element of elements) {
    // A fragment has no tag name to hang an attribute on, so it is not addressable and gets no id.
    if (!element.tagName) continue;
    const existing = idOf(element);
    const id = existing ?? sdexIdFor(filePath, element.nodePath);
    ids.set(id, { file: filePath, nodePath: element.nodePath });
    if (!existing) splicer.appendLeft(element.nameEnd, ` ${SDEX_ID_ATTR}="${id}"`);
    count += 1;
  }

  return { source: splicer.toString(), ids, count };
}

/** Every id a folder's files carry, so a click can be resolved without re-parsing on the way. */
export function mergeIds(parts: IdMap[]): IdMap {
  const merged: IdMap = new Map();
  for (const part of parts) for (const [id, ref] of part) merged.set(id, ref);
  return merged;
}
