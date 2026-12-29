/**
 * A design edit, applied to one node of one file.
 *
 * The edit names an element by its id. The file is parsed to find that element and the exact span of the
 * thing being changed, and then that span alone is overwritten in the original text. Nothing is
 * re-serialised, so everything the edit did not touch comes back byte for byte: comments, quote style,
 * line breaks, the alignment of an attribute list, the blank line somebody left at the top.
 *
 * A reprint would have been shorter to write and wrong to ship: adding one attribute through the printer
 * reflows the whole opening tag, and the person's file comes back with formatting they never chose. The
 * AST is the map here, and the source text is the ground.
 *
 * When an edit cannot be made without destroying something the person wrote, it says so and changes
 * nothing. A silent no-op that reports success is worse than a refusal, because the canvas would show
 * the change and the file would not have it.
 */

import { elementsIn, idOf, magicString, parseFile } from "./locate";

export type TextEdit = { kind: "text"; text: string };
export type StyleEdit = { kind: "style"; property: string; value: string | null };
export type PropEdit = { kind: "prop"; property: string; value: string | null };
export type NodeEdit = TextEdit | StyleEdit | PropEdit;

export type TransformResult = { ok: true; source: string; changed: boolean } | { ok: false; message: string };

type Property = { key: string; start: number; end: number; valueSpan: { start: number; end: number } | null };

/** The properties of an object literal, with spans in the coordinate space of the whole file. */
async function propertiesIn(source: string, objectSpan: { start: number; end: number }): Promise<Property[]> {
  const inner = source.slice(objectSpan.start, objectSpan.end);
  let ast: Record<string, any>;
  try {
    ast = await parseFile(`(${inner})`, "snippet.tsx");
  } catch {
    return [];
  }
  const statement = (ast.program?.body ?? [])[0] as Record<string, any> | undefined;
  const expression = statement?.expression ?? null;
  if (!expression || expression.type !== "ObjectExpression") return [];
  const offset = objectSpan.start - 1;
  const properties: Property[] = [];
  for (const entry of (expression.properties ?? []) as Record<string, any>[]) {
    if (entry.type !== "ObjectProperty") continue;
    const keyNode = entry.key ?? {};
    const key = String(keyNode.name ?? keyNode.value ?? "");
    if (!key) continue;
    properties.push({
      key,
      start: entry.start + offset,
      end: entry.end + offset,
      valueSpan: entry.value ? { start: entry.value.start + offset, end: entry.value.end + offset } : null,
    });
  }
  return properties;
}

/** A JS string for a value, quoted the way an attribute or an object entry wants it. */
function quoted(value: string): string {
  return JSON.stringify(value);
}

/** The children of an element, as JSX that reads back as exactly this text. */
function asJsxText(text: string): string {
  if (!/[{}<>]/.test(text)) return text;
  return `{${quoted(text)}}`;
}

/** Remove a property, taking the comma that separated it with it so the object still parses. */
function removeSpan(source: string, start: number, end: number): { start: number; end: number } {
  let from = start;
  let to = end;
  // A comma after it, with the whitespace before the next entry.
  let cursor = to;
  while (cursor < source.length && /\s/.test(source[cursor] ?? "")) cursor += 1;
  if (source[cursor] === ",") {
    cursor += 1;
    while (cursor < source.length && /[ \t]/.test(source[cursor] ?? "")) cursor += 1;
    return { start: from, end: cursor };
  }
  // Otherwise the comma before it belongs to the previous entry.
  let back = from - 1;
  while (back >= 0 && /\s/.test(source[back] ?? "")) back -= 1;
  if (source[back] === ",") from = back;
  return { start: from, end: to };
}

/**
 * Apply one edit to the element with this id and return the whole file.
 *
 * A text edit replaces the element's children. A style edit rewrites the one entry of the element's
 * style object, and removes it when the value is null. A prop edit sets, adds or removes the attribute
 * with that name.
 */
export async function applyNodeEdit(source: string, id: string, edit: NodeEdit, nodePath?: string): Promise<TransformResult> {
  let elements: Awaited<ReturnType<typeof elementsIn>>;
  try {
    elements = await elementsIn(source);
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : "this file could not be parsed" };
  }
  // The id is on the element when the source was instrumented, and absent when it was not: a linked
  // folder is the person's own file, so the id usually has to be matched through the position it was
  // derived from instead. Both name the same element, because the id is a hash of that position.
  const target = elements.find((element) => idOf(element) === id)
    ?? (nodePath ? elements.find((element) => element.nodePath === nodePath) : undefined);
  if (!target) return { ok: false, message: "That element is no longer in the file. Re-read the folder and try again." };

  const Splicer = await magicString();
  const splicer = new Splicer(source);

  if (edit.kind === "text") {
    if (!target.textOnly) {
      return { ok: false, message: "This element holds other elements. Click the element you want inside it." };
    }
    const inner = asJsxText(edit.text);
    if (target.selfClosing) {
      const at = target.openingSpan.end - 2;
      if (source.slice(at, target.openingSpan.end) !== "/>") {
        return { ok: false, message: "This element could not be given text without changing its tag." };
      }
      splicer.overwrite(at, target.openingSpan.end, `>${inner}</${target.tagName}>`);
    } else if (target.childrenSpan) {
      // Keep the shape of what was there: an element written across three lines stays across three
      // lines, with its own indentation, and only the text inside it changes.
      const span = target.childrenSpan;
      const existing = source.slice(span.start, span.end);
      const lead = /^\s*/.exec(existing)?.[0] ?? "";
      const trail = /\s*$/.exec(existing)?.[0] ?? "";
      const replacement = existing.trim() === "" || !existing.includes("\n") ? inner : `${lead}${inner}${trail}`;
      splicer.overwrite(span.start, span.end, replacement);
    } else {
      return { ok: false, message: "This element has no place for text." };
    }
  } else {
    const attributeName = edit.kind === "style" ? "style" : edit.property;
    const attribute = target.attributes.find((candidate) => candidate.name === attributeName);

    if (edit.kind === "style") {
      if (edit.value === null) {
        if (!attribute) return { ok: true, source, changed: false };
        if (!attribute.objectSpan) {
          const span = removeSpan(source, attribute.span.start - 1, attribute.span.end);
          splicer.remove(span.start, span.end);
        } else {
          const properties = await propertiesIn(source, attribute.objectSpan);
          const found = properties.find((property) => property.key === edit.property);
          if (!found) return { ok: true, source, changed: false };
          const span = removeSpan(source, found.start, found.end);
          splicer.remove(span.start, span.end);
        }
      } else if (!attribute) {
        splicer.appendLeft(target.nameEnd, ` style={{ ${edit.property}: ${quoted(edit.value)} }}`);
      } else if (attribute.objectSpan) {
        const properties = await propertiesIn(source, attribute.objectSpan);
        const found = properties.find((property) => property.key === edit.property);
        if (found?.valueSpan) {
          splicer.overwrite(found.valueSpan.start, found.valueSpan.end, quoted(edit.value));
        } else {
          const at = attribute.objectSpan.end - 1;
          splicer.appendLeft(at, `${properties.length > 0 ? ", " : " "}${edit.property}: ${quoted(edit.value)}${properties.length > 0 ? "" : " "}`);
        }
      } else if (attribute.valueSpan) {
        splicer.overwrite(attribute.valueSpan.start, attribute.valueSpan.end, `{{ ${edit.property}: ${quoted(edit.value)} }}`);
      } else {
        splicer.appendLeft(attribute.span.end, `={{ ${edit.property}: ${quoted(edit.value)} }}`);
      }
    } else if (edit.value === null) {
      if (!attribute) return { ok: true, source, changed: false };
      const span = removeSpan(source, attribute.span.start - 1, attribute.span.end);
      splicer.remove(span.start, span.end);
    } else if (!attribute) {
      splicer.appendLeft(target.nameEnd, ` ${edit.property}=${quoted(edit.value)}`);
    } else if (attribute.valueSpan) {
      splicer.overwrite(attribute.valueSpan.start, attribute.valueSpan.end, quoted(edit.value));
    } else {
      splicer.appendLeft(attribute.span.end, `=${quoted(edit.value)}`);
    }
  }

  const next = splicer.toString();
  if (next === source) return { ok: true, source, changed: false };
  return { ok: true, source: next, changed: true };
}
