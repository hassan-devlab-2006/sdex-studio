import type { ForgeNode } from "@/lib/ast/types";
import { CATALOG_CATEGORIES, TEMPLATE_CATALOG } from "@/lib/ast/templates/catalog";

/**
 * One catalog for everything a person can browse and put on a page.
 *
 * The editor grew three browsers - the home feed, the library panel and the canvas side picker -
 * each with its own list, its own filter and its own idea of what an item is. They all read this
 * shape now: one item, one kind, one search. A surface decides what to show and what picking does;
 * it does not decide what exists.
 */

export type AssetKind = "template" | "section" | "element" | "character" | "mascot" | "icon" | "font";

export type AssetItem = {
  /** Stable id across every surface: the same template is the same item in the library and the picker. */
  id: string;
  kind: AssetKind;
  title: string;
  /** The small line under the title: a category, a credit, a count. */
  meta: string;
  /** Optional filter bucket inside a kind, e.g. a template category or a character family. */
  cat?: string;
  /** What picking it does. Every surface passes its own handler; the item itself is pure data. */
  pick?: (item: AssetItem) => void;
  /** A node to build when the item is dropped or inserted, when the item is a part rather than a document. */
  node?: () => ForgeNode;
  /** Drag payload mime and value, for surfaces that let you drag the item out of the browser. */
  drag?: { mime: string; payload: unknown };
};

export const KIND_LABEL: Record<AssetKind, string> = {
  template: "Templates",
  section: "Sections",
  element: "Elements",
  character: "Characters",
  mascot: "Mascots",
  icon: "Icons",
  font: "Fonts",
};

export const KIND_ORDER: AssetKind[] = ["template", "section", "element", "character", "mascot", "icon", "font"];

const norm = (x: string) => x.toLowerCase().replace(/[^a-z0-9 ]/g, "");

/** Rank a match so an exact name comes first, a prefix second, a word inside third. */
function rank(title: string, needle: string): number {
  if (!needle) return 3;
  const t = norm(title);
  const n = norm(needle);
  if (t === n) return 0;
  if (t.startsWith(n) && t.length - n.length <= 1) return 1;
  if (t.startsWith(n)) return 2;
  return 3;
}

export function searchAssets(items: AssetItem[], query: string, kind?: AssetKind | "all", cat?: string): AssetItem[] {
  const needle = query.trim().toLowerCase();
  const nn = norm(needle);
  return items
    .filter((item) => (kind && kind !== "all" ? item.kind === kind : true))
    .filter((item) => (!cat || cat === "all" ? true : item.cat === cat))
    .filter((item) => !needle || `${item.title} ${item.meta}`.toLowerCase().includes(needle) || norm(item.title).includes(nn))
    .map((item, index) => ({ item, index, r: rank(item.title, needle) }))
    .sort((a, b) => a.r - b.r || a.index - b.index)
    .map((x) => x.item);
}

/** Every template, as an item. The one place the template list becomes browsable items. */
export function templateItems(pick?: (item: AssetItem) => void, list: { id: string; name: string; category: string; categoryLabel: string }[] = TEMPLATE_CATALOG): AssetItem[] {
  return list.map((t) => ({
    id: `tpl:${t.id}`,
    kind: "template" as const,
    title: t.name,
    meta: t.categoryLabel,
    cat: String(t.category),
    pick,
  }));
}

/** Counts per kind, for the chips. One pass, so every surface shows the same numbers. */
export function kindCounts(items: AssetItem[]): Record<AssetKind, number> {
  const out = { template: 0, section: 0, element: 0, character: 0, mascot: 0, icon: 0, font: 0 } as Record<AssetKind, number>;
  for (const item of items) out[item.kind] += 1;
  return out;
}

/** Category labels for template chips, keyed by the same ids the items carry. */
export const TEMPLATE_CAT_LABELS: Record<string, string> = Object.fromEntries(
  CATALOG_CATEGORIES.map((c) => [c.id as string, c.label]),
);

/**
 * Category chips for one kind, counted from the items actually present, so a chip can never
 * promise a bucket the grid cannot fill. Biggest buckets first.
 */
export function catChips(items: AssetItem[], labels: Record<string, string> = {}): { id: string; label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const it of items) if (it.cat) counts.set(it.cat, (counts.get(it.cat) ?? 0) + 1);
  return [...counts.entries()]
    .map(([id, count]) => ({ id, label: labels[id] ?? id, count }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
