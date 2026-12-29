/**
 * A design edit, applied to one node of one file.
 *
 * The edit names an element by its id. recast parses the file, the element is found by that id, the one
 * thing that changed is replaced, and the file is reprinted - and because recast keeps the original text
 * of every node it did not touch, the rest of the file comes back byte for byte: comments, quotes, line
 * breaks, indentation.
 */

import { SDEX_ID_ATTR } from "./ids";

type AnyNode = { type?: string; [key: string]: unknown };
type Recast = { parse: Function; print: Function; types: { visit: Function; namedTypes: Record<string, { check: (value: unknown) => boolean }> } };

async function recast(): Promise<Recast> {
  const name = "recast";
  return (await import(/* @vite-ignore */ name)) as unknown as Recast;
}

async function parser(): Promise<unknown> {
  const name = "recast/parsers/babel-ts";
  return (await import(/* @vite-ignore */ name)) as unknown;
}

export type TextEdit = { kind: "text"; text: string };
export type StyleEdit = { kind: "style"; property: string; value: string | null };
export type PropEdit = { kind: "prop"; property: string; value: string | null };
export type NodeEdit = TextEdit | StyleEdit | PropEdit;

export type TransformResult = { ok: true; source: string; changed: boolean } | { ok: false; message: string };

/** The element carrying this id, as an AST node, or null. */
function findElement(ast: unknown, types: Recast["types"], id: string): AnyNode | null {
  let found: AnyNode | null = null;
  types.visit(ast, {
    visitJSXOpeningElement(this: { traverse: (path: unknown) => void }, path: { node: AnyNode }) {
      const attributes = (path.node.attributes as { type?: string; name?: { name?: string }; value?: { value?: string } }[] | undefined) ?? [];
      const named = attributes.find((attribute) => attribute.type === "JSXAttribute" && attribute.name?.name === SDEX_ID_ATTR);
      if (named?.value?.value === id) {
        found = path.node;
        return false;
      }
      this.traverse(path);
      return undefined;
    },
  } as never);
  return found;
}

/**
 * Apply one edit to the element with this id and return the whole file.
 *
 * A text edit replaces the element's children with the new text. A style or prop edit rewrites the one
 * entry in the object it lives in, and removes it when the value is null.
 */
export async function applyNodeEdit(source: string, id: string, edit: NodeEdit): Promise<TransformResult> {
  const { parse, print, types } = await recast();
  const babelParser = await parser();
  let ast: { program?: { body?: AnyNode[] } };
  try {
    ast = parse(source, { parser: babelParser });
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "this file could not be parsed" };
  }
  const opening = findElement(ast, types, id);
  if (!opening) return { ok: false, message: "That element is no longer in the file. Re-read the folder and try again." };

  // The element's children live on the parent JSXElement, not on the opening tag.
  const parent = (opening as unknown as { parent?: AnyNode }).parent ?? null;
  const target = parent && parent.type === "JSXElement" ? parent : opening;
  let changed = false;

  if (edit.kind === "text") {
    const children = (target.children as AnyNode[] | undefined) ?? [];
    const existing = children.find((child) => child.type === "JSXText");
    if (!existing || String(existing.value ?? "").trim() !== edit.text) {
      target.children = edit.text ? [{ type: "JSXText", value: edit.text, raw: edit.text }] : [];
      changed = true;
    }
  } else {
    const attributes = (opening.attributes as AnyNode[]) ?? [];
    const name = edit.kind === "style" ? "style" : edit.property;
    const attribute = attributes.find(
      (candidate) => candidate.type === "JSXAttribute" && (candidate.name as { name?: string } | undefined)?.name === name,
    );
    const property = edit.kind === "style" ? edit.property : edit.property;
    if (!attribute) {
      if (edit.value === null) return { ok: true, source, changed: false };
      const entry = { type: "ObjectProperty", key: { type: "Identifier", name: property }, value: { type: "StringLiteral", value: edit.value } };
      attributes.push({ type: "JSXAttribute", name: { type: "JSXIdentifier", name }, value: { type: "JSXExpressionContainer", expression: { type: "ObjectExpression", properties: [entry] } } } as never);
      opening.attributes = attributes;
      changed = true;
    } else {
      const value = attribute.value as AnyNode | undefined;
      const object = value && value.type === "JSXExpressionContainer" ? (value.expression as AnyNode) : null;
      const properties = (object?.properties as AnyNode[] | undefined) ?? [];
      const index = properties.findIndex((entry) => {
        const key = entry.key as { name?: string; value?: string } | undefined;
        return key?.name === property || key?.value === property;
      });
      if (edit.value === null) {
        if (index < 0) return { ok: true, source, changed: false };
        properties.splice(index, 1);
        object!.properties = properties;
        changed = true;
      } else {
        const next = { type: "ObjectProperty", key: { type: "Identifier", name: property }, value: { type: "StringLiteral", value: edit.value } };
        if (index < 0) properties.push(next);
        else properties[index] = next;
        if (!object) {
          attribute.value = { type: "JSXExpressionContainer", expression: { type: "ObjectExpression", properties } } as never;
        } else {
          object.properties = properties;
        }
        changed = true;
      }
    }
  }

  if (!changed) return { ok: true, source, changed: false };
  return { ok: true, source: print(ast).code, changed: true };
}
