import type { ForgeNode } from "./types";
import { uid } from "./types";
import { CONTAINER_TYPES } from "./registry";

export function findNode(root: ForgeNode, id: string): ForgeNode | null {
  if (root.id === id) return root;
  for (const child of root.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

export function findParent(root: ForgeNode, id: string): ForgeNode | null {
  for (const child of root.children) {
    if (child.id === id) return root;
    const found = findParent(child, id);
    if (found) return found;
  }
  return null;
}

export function pathTo(root: ForgeNode, id: string): ForgeNode[] {
  if (root.id === id) return [root];
  for (const child of root.children) {
    const p = pathTo(child, id);
    if (p.length) return [root, ...p];
  }
  return [];
}

/** Maps children but keeps the same array (and so the same parent) when no child changed, so memoized renderers skip untouched branches. */
function mapShared(root: ForgeNode, fn: (c: ForgeNode) => ForgeNode): ForgeNode {
  let changed = false;
  const children = root.children.map((c) => { const n = fn(c); if (n !== c) changed = true; return n; });
  return changed ? { ...root, children } : root;
}

export function updateNode(root: ForgeNode, id: string, updater: (node: ForgeNode) => ForgeNode): ForgeNode {
  if (root.id === id) return updater(root);
  if (!root.children.length) return root;
  return mapShared(root, (child) => updateNode(child, id, updater));
}

export function removeNode(root: ForgeNode, id: string): ForgeNode {
  const kept = root.children.filter((child) => child.id !== id);
  const base = kept.length === root.children.length ? root : { ...root, children: kept };
  return mapShared(base, (child) => removeNode(child, id));
}

export function insertChild(root: ForgeNode, parentId: string, child: ForgeNode, index?: number): ForgeNode {
  if (root.id === parentId) {
    const children = [...root.children];
    const at = index === undefined ? children.length : Math.max(0, Math.min(index, children.length));
    children.splice(at, 0, child);
    return { ...root, children };
  }
  return mapShared(root, (c) => insertChild(c, parentId, child, index));
}

export function insertAfter(root: ForgeNode, targetId: string, child: ForgeNode): ForgeNode {
  if (root.id === targetId) return root;
  const idx = root.children.findIndex((c) => c.id === targetId);
  if (idx >= 0) {
    const children = [...root.children];
    children.splice(idx + 1, 0, child);
    return { ...root, children };
  }
  return mapShared(root, (c) => insertAfter(c, targetId, child));
}

export function insertBefore(root: ForgeNode, targetId: string, child: ForgeNode): ForgeNode {
  if (root.id === targetId) return root;
  const idx = root.children.findIndex((c) => c.id === targetId);
  if (idx >= 0) {
    const children = [...root.children];
    children.splice(idx, 0, child);
    return { ...root, children };
  }
  return mapShared(root, (c) => insertBefore(c, targetId, child));
}

export function moveNode(root: ForgeNode, id: string, parentId: string, index?: number): ForgeNode {
  const node = findNode(root, id);
  if (!node) return root;
  if (id === parentId) return root;
  if (findNode(node, parentId)) return root;
  // Validate the parent before removing anything: insertChild ignores a missing parent, which would drop the node.
  if (!findNode(root, parentId)) return root;
  const without = removeNode(root, id);
  return insertChild(without, parentId, node, index);
}

/**
 * Move several blocks into one parent at once, keeping the order they had in the document.
 *
 * The blocks are taken out first and then put back together at the same spot, so dragging a
 * selection never drops one of them somewhere else by accident, and the caller can commit the
 * whole move as a single change.
 */
export function moveNodes(root: ForgeNode, ids: string[], parentId: string, index?: number): ForgeNode {
  const wanted = [...new Set(ids)].filter((id) => id && id !== root.id);
  const found = wanted.map((id) => findNode(root, id)).filter((node): node is ForgeNode => Boolean(node));
  if (!found.length) return root;
  // Validate the parent before removing anything, or the whole selection would be lost.
  if (!findNode(root, parentId)) return root;
  // A block cannot be moved inside itself, or inside one of the blocks moving with it.
  if (found.some((node) => node.id === parentId || findNode(node, parentId))) return root;
  const documentOrder = flatten(root).map(({ node }) => node.id);
  // A block whose ancestor is also selected travels inside that ancestor; moving it too would duplicate its id.
  const top = found.filter((node) => !found.some((other) => other.id !== node.id && findNode(other, node.id)));
  const inOrder = [...top].sort((a, b) => documentOrder.indexOf(a.id) - documentOrder.indexOf(b.id));

  let ast = root;
  for (const node of inOrder) ast = removeNode(ast, node.id);
  const at = index === undefined ? (findNode(ast, parentId)?.children.length ?? 0) : index;
  inOrder.forEach((node, offset) => {
    ast = insertChild(ast, parentId, node, at + offset);
  });
  return ast;
}

export function cloneWithNewIds(node: ForgeNode): ForgeNode {
  // A copy is a different set of ids, so a group's record of where its children came from no longer
  // describes it; the copy ungroups the ordinary way instead of chasing stale ids.
  const { origin: _origin, ...rest } = node;
  void _origin;
  return {
    ...rest,
    id: uid(node.type.toLowerCase().slice(0, 3)),
    children: node.children.map(cloneWithNewIds),
  };
}

export function isDescendant(root: ForgeNode, ancestorId: string, nodeId: string): boolean {
  const ancestor = findNode(root, ancestorId);
  if (!ancestor) return false;
  return Boolean(findNode(ancestor, nodeId)) && ancestorId !== nodeId;
}

export function countNodes(root: ForgeNode): number {
  return 1 + root.children.reduce((sum, child) => sum + countNodes(child), 0);
}

export function flatten(root: ForgeNode, depth = 0): { node: ForgeNode; depth: number }[] {
  return [{ node: root, depth }, ...root.children.flatMap((child) => flatten(child, depth + 1))];
}

export function canContain(type: string): boolean {
  return CONTAINER_TYPES.has(type);
}

export function siblingIndex(root: ForgeNode, id: string): number {
  const parent = findParent(root, id);
  if (!parent) return -1;
  return parent.children.findIndex((c) => c.id === id);
}

export function moveSibling(root: ForgeNode, id: string, direction: -1 | 1): ForgeNode {
  const parent = findParent(root, id);
  if (!parent) return root;
  const idx = parent.children.findIndex((c) => c.id === id);
  const next = idx + direction;
  if (idx < 0 || next < 0 || next >= parent.children.length) return root;
  const children = [...parent.children];
  const [item] = children.splice(idx, 1);
  children.splice(next, 0, item);
  return updateNode(root, parent.id, (node) => ({ ...node, children }));
}

export function renameNode(root: ForgeNode, id: string, name: string): ForgeNode {
  return updateNode(root, id, (node) => ({ ...node, name }));
}

const HEX_RE = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;

/** Colors used anywhere in a project's styles (including gradients, borders, shadows), most used first. */
export function collectColors(root: ForgeNode, limit = 24): string[] {
  const counts = new Map<string, number>();
  const walk = (n: ForgeNode) => {
    for (const v of Object.values(n.style)) {
      for (const m of v.match(HEX_RE) ?? []) {
        const k = m.length === 4 ? "#" + m[1] + m[1] + m[2] + m[2] + m[3] + m[3] : m;
        counts.set(k.toUpperCase(), (counts.get(k.toUpperCase()) ?? 0) + 1);
      }
    }
    n.children.forEach(walk);
  };
  walk(root);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([c]) => c);
}

/** Change one color everywhere in the project. */
export function recolorAll(root: ForgeNode, from: string, to: string): ForgeNode {
  const norm = (m: string) => (m.length === 4 ? "#" + m[1] + m[1] + m[2] + m[2] + m[3] + m[3] : m).toUpperCase();
  const f = from.toUpperCase();
  const map = (n: ForgeNode): ForgeNode => {
    const style: Record<string, string> = {};
    for (const [k, v] of Object.entries(n.style)) style[k] = v.replace(HEX_RE, (m) => (norm(m) === f ? to : m));
    return { ...n, style, children: n.children.map(map) };
  };
  return map(root);
}

/** Find and replace text across names, text, placeholders and alt text. Returns the new tree and how many places changed. */
/** Mix a hex toward white (k>0) or black (k<0); k in -1..1. */
export function shadeHex(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const t = k > 0 ? 255 : 0;
  const w = Math.min(1, Math.abs(k));
  const ch = (x: number) => Math.round(x + (t - x) * w).toString(16).padStart(2, "0");
  return `#${ch(n >> 16)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}

/** Hex + alpha (0..1) -> rgba() string. */
export function hexA(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}

/** Multi-stop gradient across hues: linear at an angle, or radial from a position. */
export function gradientCss(colors: string[], kind: "linear" | "radial", angle: number): string {
  const stops = colors.map((c, i) => `${c} ${Math.round((i / (colors.length - 1)) * 100)}%`).join(", ");
  return kind === "radial" ? `radial-gradient(120% 120% at 30% 20%, ${stops})` : `linear-gradient(${angle}deg, ${stops})`;
}

/** Build chart bar nodes scaled to values, preserving existing bar styling and the last-bar highlight. */
export function buildChartBars(barsRow: ForgeNode, vals: number[], nid: () => string): ForgeNode[] {
  const first = barsRow.children[0];
  const last = barsRow.children[barsRow.children.length - 1];
  const containerH = parseFloat(String((barsRow.style as Record<string, string> | undefined)?.height ?? "80")) || 80;
  const max = Math.max(...vals, 1);
  return vals.map((v, i) => ({
    id: nid(),
    type: "Box",
    name: `Bar ${i + 1}`,
    props: {},
    style: {
      ...((i === vals.length - 1 ? last : first)?.style ?? {}),
      flex: "1",
      height: `${Math.max(4, Math.round((v / max) * containerH))}px`,
      background: i === vals.length - 1 ? (last?.style?.background ?? "#d9d9e1") : (first?.style?.background ?? "#24242c"),
    },
    children: [],
  }));
}

/** Rebuild a table's children from rows of cell values, cloning header/body row templates to keep styling. */
export function buildTableChildren(table: ForgeNode, rows: unknown[][], header: string[] | null, nid: () => string): ForgeNode[] {
  const headerTemplate = table.children[0];
  const bodyTemplate = table.children[1];
  const buildRow = (template: ForgeNode, cells: unknown[], name: string): ForgeNode => ({
    ...template,
    id: nid(),
    name,
    children: cells.map((cell, i) => {
      const t = template.children[Math.min(i, template.children.length - 1)];
      return { ...t, id: nid(), props: { ...t.props, text: String(cell) } };
    }),
  });
  return [
    header ? buildRow(headerTemplate, header, "Table header") : headerTemplate,
    ...rows.map((r) => buildRow(bodyTemplate, r, `Row ${String(r[0])}`)),
  ];
}

export function replaceTextAll(root: ForgeNode, find: string, rep: string, opts: { whole?: boolean; preserveCase?: boolean } = {}): { ast: ForgeNode; count: number } {
  let count = 0;
  const esc = find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(opts.whole ? `\\b${esc}\\b` : esc, "gi");
  const sub = (s: string) => s.replace(re, (m) => {
    count++;
    if (!opts.preserveCase) return rep;
    if (m.length > 1 && m === m.toUpperCase()) return rep.toUpperCase();
    if (m[0] && m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase()) return rep[0].toUpperCase() + rep.slice(1);
    return rep.toLowerCase();
  });
  const map = (n: ForgeNode): ForgeNode => {
    const props: Record<string, string> = { ...n.props };
    for (const k of ["text", "placeholder", "alt"]) if (typeof props[k] === "string") props[k] = sub(props[k]);
    return { ...n, name: sub(n.name), props, children: n.children.map(map) };
  };
  if (!find) return { ast: root, count: 0 };
  return { ast: map(root), count };
}
