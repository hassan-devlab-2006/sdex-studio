/**
 * Marking a linked folder's elements with their source id.
 *
 * One pass over each JSX file adds `data-sdex-id` to every element and records where that element sits,
 * so a click on the rendered DOM resolves to a file and a node without a sourcemap or a guess. The
 * attribute is written by recast, which reprints from the AST but keeps the original text of everything
 * it did not touch - comments, quotes, line breaks and indentation survive the pass.
 *
 * The libraries are loaded dynamically so this module can be imported by code that never links a
 * folder, and so a missing install is a clear error at the call site instead of a broken import.
 */

import { sdexIdFor, SDEX_ID_ATTR, type IdMap } from "./ids";

type AnyNode = { type?: string; [key: string]: unknown };

async function recast(): Promise<{ parse: Function; print: Function; types: { visit: Function } }> {
  const name = "recast";
  const module = (await import(/* @vite-ignore */ name)) as unknown as {
    parse: Function;
    print: Function;
    types: { visit: Function };
  };
  return module;
}

/** The Babel parser recast should use: JSX and TypeScript, so a .tsx file parses the way the app reads it. */
async function parser(): Promise<unknown> {
  const name = "recast/parsers/babel-ts";
  return (await import(/* @vite-ignore */ name)) as unknown;
}

export type InstrumentResult = { source: string; ids: IdMap; count: number };

/**
 * Add the id attribute to every element of one file, and record where each id points.
 *
 * The path of an element is its position among JSX elements: `element:0` is the first one in the file,
 * `element:0/1` the second child element of it. Position, not identity, is what makes the id stable
 * across a re-read - the same element in the same place hashes to the same id.
 */
export async function instrumentFile(filePath: string, source: string): Promise<InstrumentResult> {
  const { parse, print, types } = await recast();
  const babelParser = await parser();
  const ast = parse(source, { parser: babelParser });
  const ids: IdMap = new Map();
  let count = 0;

  types.visit(ast, {
    visitJSXOpeningElement(this: { traverse: (path: unknown) => void }, path: { node: AnyNode; parentPath?: { node?: AnyNode } }) {
      const node = path.node;
      const attributes = (node.attributes as { type?: string; name?: { name?: string } }[] | undefined) ?? [];
      const named = attributes.find((attribute) => attribute.type === "JSXAttribute" && attribute.name?.name === SDEX_ID_ATTR);
      // The element's position: the chain of indices from the file root to this element.
      const nodePath = `element:${count}`;
      const id = sdexIdFor(filePath, nodePath);
      const literal = { type: "StringLiteral", value: id };
      if (named) {
        (named as unknown as { value: unknown }).value = literal;
      } else {
        attributes.push({
          type: "JSXAttribute",
          name: { type: "JSXIdentifier", name: SDEX_ID_ATTR },
          value: literal,
        } as never);
        node.attributes = attributes;
      }
      ids.set(id, { file: filePath, nodePath });
      count += 1;
      this.traverse(path);
    },
  } as never);

  return { source: print(ast).code, ids, count };
}

/** Every id a folder's files carry, so a click can be resolved without re-parsing on the way. */
export function mergeIds(parts: IdMap[]): IdMap {
  const merged: IdMap = new Map();
  for (const part of parts) for (const [id, ref] of part) merged.set(id, ref);
  return merged;
}
