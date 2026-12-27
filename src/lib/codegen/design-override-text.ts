import ts from "typescript";
import type { ForgeNode, ForgeProject } from "../ast/types";

// Use the same text representation as the project JSX generator.
const SAFE_TEXT = /^[\p{L}\p{M}\p{N}\p{Pc}\s.,'’\-+%$#/:!?()&|]*$/u;
function generatedText(value: string): string {
  return value && SAFE_TEXT.test(value) ? value : value ? `{${JSON.stringify(value)}}` : "";
}

type Change = { id: string; before: string; after: string };
type OrderChange = { parentId: string; before: string[]; after: string[] };
function textChanges(before: ForgeNode, after: ForgeNode): Change[] {
  const prior = new Map<string, ForgeNode>();
  const visitBefore = (n: ForgeNode) => { prior.set(n.id, n); n.children.forEach(visitBefore); };
  visitBefore(before);
  const out: Change[] = [];
  const visitAfter = (n: ForgeNode) => {
    const old = prior.get(n.id);
    if (old && old.type === n.type && !old.children.length && !n.children.length &&
      typeof old.props.text === "string" && typeof n.props.text === "string" && old.props.text !== n.props.text) {
      out.push({ id: n.id, before: old.props.text, after: n.props.text });
    }
    n.children.forEach(visitAfter);
  };
  visitAfter(after);
  return out;
}

function childOrderChanges(before: ForgeNode, after: ForgeNode): OrderChange[] {
  const prior = new Map<string, ForgeNode>();
  const visitBefore = (n: ForgeNode) => { prior.set(n.id, n); n.children.forEach(visitBefore); };
  visitBefore(before);
  const out: OrderChange[] = [];
  const visitAfter = (n: ForgeNode) => {
    const old = prior.get(n.id);
    if (old && old.type === n.type && old.children.length > 1 && old.children.length === n.children.length) {
      const beforeIds = old.children.map((child) => child.id);
      const afterIds = n.children.map((child) => child.id);
      if (new Set(beforeIds).size === beforeIds.length && new Set(afterIds).size === afterIds.length &&
        beforeIds.every((id) => afterIds.includes(id)) && beforeIds.some((id, index) => id !== afterIds[index])) {
        out.push({ parentId: n.id, before: beforeIds, after: afterIds });
      }
    }
    n.children.forEach(visitAfter);
  };
  visitAfter(after);
  return out;
}

function forgeId(node: ts.JsxElement | ts.JsxSelfClosingElement, file: ts.SourceFile): string | null {
  const attrs = ts.isJsxElement(node) ? node.openingElement.attributes.properties : node.attributes.properties;
  const values = attrs.filter((attr): attr is ts.JsxAttribute => ts.isJsxAttribute(attr) && attr.name.getText(file) === "data-forge-id")
    .map((attr) => attr.initializer && ts.isStringLiteral(attr.initializer) ? attr.initializer.text : null)
    .filter((value): value is string => value !== null);
  return values.length === 1 ? values[0]! : null;
}

/** Reorder exact JSX element spans only when the override still matches the old Canvas order. */
export function mergeDesignChildOrder(source: string, parentId: string, before: string[], after: string[]): string | null {
  const file = ts.createSourceFile("project.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  if ((file as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics.length) return null;
  const parents: ts.JsxElement[] = [];
  const childElements = new Map<string, Array<ts.JsxElement | ts.JsxSelfClosingElement>>();
  const walk = (node: ts.Node) => {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const id = forgeId(node, file);
      if (id === parentId && ts.isJsxElement(node)) parents.push(node);
      if (id && before.includes(id)) childElements.set(id, [...(childElements.get(id) ?? []), node]);
    }
    ts.forEachChild(node, walk);
  };
  walk(file);
  if (parents.length !== 1) return null;
  const parent = parents[0]!;
  const units = new Map<string, ts.JsxElement | ts.JsxSelfClosingElement>();
  for (const id of before) {
    const matches = childElements.get(id) ?? [];
    if (matches.length !== 1) return null;
    let unit: ts.Node = matches[0]!;
    while (unit.parent && unit.parent !== parent) unit = unit.parent;
    if (unit.parent !== parent || (!ts.isJsxElement(unit) && !ts.isJsxSelfClosingElement(unit))) return null;
    if ([...units.values()].includes(unit)) return null;
    units.set(id, unit);
  }
  const sourceOrder = [...units.entries()].sort(([, a], [, b]) => a.getStart(file) - b.getStart(file)).map(([id]) => id);
  if (sourceOrder.some((id, index) => id !== before[index])) return null;
  const replacements = before.map((_, index) => {
    const slot = units.get(before[index]!)!;
    const content = units.get(after[index]!)!;
    return { start: slot.getStart(file), end: slot.getEnd(), text: source.slice(content.getStart(file), content.getEnd()) };
  });
  let result = source;
  for (const edit of replacements.sort((a, b) => b.start - a.start)) {
    result = result.slice(0, edit.start) + edit.text + result.slice(edit.end);
  }
  return result;
}

/** Update exactly one simple JSX text child when its identity and old text are unambiguous. */
export function mergeDesignText(source: string, id: string, before: string, after: string): string | null {
  const file = ts.createSourceFile("project.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  if ((file as ts.SourceFile & { parseDiagnostics: readonly ts.Diagnostic[] }).parseDiagnostics.length) return null;
  let count = 0;
  let range: { start: number; end: number } | undefined;
  const walk = (node: ts.Node) => {
    if (ts.isJsxElement(node)) {
      const attrs = node.openingElement.attributes.properties.filter((p): p is ts.JsxAttribute =>
        ts.isJsxAttribute(p) && p.name.getText(file) === "data-forge-id");
      const matches = attrs.filter((attr) => attr.initializer && ts.isStringLiteral(attr.initializer) && attr.initializer.text === id);
      if (matches.length) {
        count++;
        // Reject nested content, comments, or formatting around the content rather than overwrite it.
        if (attrs.length === 1 && node.children.length === 1) {
          const child = node.children[0]!;
          const raw = source.slice(child.getFullStart(), child.getEnd());
          let plainRange: { start: number; end: number } | undefined;
          if (ts.isJsxText(child) && before.length > 0) {
            const startInChild = raw.indexOf(before);
            const nextMatch = raw.indexOf(before, startInChild + before.length);
            if (startInChild >= 0 && nextMatch === -1) {
              const prefix = raw.slice(0, startInChild);
              const suffix = raw.slice(startInChild + before.length);
              if (/^\s*$/u.test(prefix) && /^\s*$/u.test(suffix)) {
                plainRange = {
                  start: child.getFullStart() + startInChild,
                  end: child.getFullStart() + startInChild + before.length,
                };
              }
            }
          }
          const expr = ts.isJsxExpression(child) && child.expression && ts.isStringLiteral(child.expression) && child.expression.text === before && raw === `{${child.expression.getText(file)}}`;
          if (plainRange) range = plainRange;
          else if (expr) range = { start: child.getFullStart(), end: child.getEnd() };
        }
      }
    } else if (ts.isJsxSelfClosingElement(node)) {
      const attrs = node.attributes.properties.filter((p): p is ts.JsxAttribute =>
        ts.isJsxAttribute(p) && p.name.getText(file) === "data-forge-id");
      if (attrs.some((attr) => attr.initializer && ts.isStringLiteral(attr.initializer) && attr.initializer.text === id)) count++;
    }
    ts.forEachChild(node, walk);
  };
  walk(file);
  if (count !== 1 || !range) return null;
  return source.slice(0, range.start) + generatedText(after) + source.slice(range.end);
}

/** Only touch user source files that contain a changed node identity. On conflict preserve every byte. */
export function rebaseDesignTextOverrides(before: ForgeProject, after: ForgeProject): { project: ForgeProject; conflicts: string[] } {
  if (before.ast === after.ast || !before.codeFiles || before.codeFiles !== after.codeFiles) return { project: after, conflicts: [] };
  const files = Object.entries(before.codeFiles).filter(([path, text]) => /\.[jt]sx$/i.test(path) && text.includes("data-forge-id"));
  if (!files.length) return { project: after, conflicts: [] };
  const changes = textChanges(before.ast, after.ast);
  const orders = childOrderChanges(before.ast, after.ast);
  if (!changes.length && !orders.length) return { project: after, conflicts: [] };
  const result = { ...before.codeFiles };
  const conflicts = new Set<string>();
  let modified = false;
  for (const [path, original] of files) {
    let source = original;
    let pathModified = false;
    let pathConflict = false;
    for (const change of changes) {
      if (!source.includes(change.id)) continue;
      const merged = mergeDesignText(source, change.id, change.before, change.after);
      if (merged === null) pathConflict = true;
      else if (merged !== source) { source = merged; pathModified = true; }
    }
    for (const order of orders) {
      if (!source.includes(order.parentId)) continue;
      const merged = mergeDesignChildOrder(source, order.parentId, order.before, order.after);
      if (merged === null) pathConflict = true;
      else if (merged !== source) { source = merged; pathModified = true; }
    }
    if (pathConflict) conflicts.add(path);
    else if (pathModified) { result[path] = source; modified = true; }
  }
  return { project: modified ? { ...after, codeFiles: result } : after, conflicts: [...conflicts] };
}
