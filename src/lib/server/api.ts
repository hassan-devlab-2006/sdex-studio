import { sanitizeNode, validateNode, safeStyleValue } from "@/lib/ast/validate";
import { ELEMENTS } from "@/lib/ast/registry";
import { findNode, insertChild, removeNode, updateNode, countNodes, canContain } from "@/lib/ast/ops";
import { generateProjectFiles } from "@/lib/codegen/react";
import { applyCodeOverrides } from "@/lib/codegen/code-overrides";
import { sanitizeProjectCodeFiles } from "@/lib/codegen/code-files";
import { uid, type ForgeNode } from "@/lib/ast/types";
import { markActivity } from "./activity";
import { writeProject, getProject, hydrate, beginBatch, endBatch, authorize, snapshot as storeSnapshot, type ApiProject } from "./store";

// During an apply_ops batch the per-op snapshots are suppressed; the batch takes one snapshot up front.
let inBatch = false;
const snapshot = (id: string) => { if (!inBatch) storeSnapshot(id); };

export type Result<T = unknown> = { ok: true; data: T } | { ok: false; status: number; error: string };
const fail = (status: number, error: string): Result<never> => ({ ok: false, status, error });

/** Give every node (and the whole subtree) a fresh unique id unless it already has one. */
export function ensureIds(node: ForgeNode): ForgeNode {
  // Agents often send partial styles and rely on the element's defaults (a Row is a flex row, a Grid is a grid).
  // Fill the defaults in here so the editor preview and the exported code look the same as intended.
  const def = ELEMENTS[node.type]?.defaults;
  return { ...node, id: node.id || uid("n"), props: { ...(def?.props ?? {}), ...(node.props ?? {}) }, style: { ...(def?.style ?? {}), ...(node.style ?? {}) }, children: (node.children ?? []).map(ensureIds), name: node.name ?? node.type };
}
const fresh = (n: ForgeNode): ForgeNode => ({ ...n, id: uid("n"), children: n.children.map(fresh) });
function clean(raw: unknown, newIds = false): Result<ForgeNode> {
  if (!raw || typeof raw !== "object") return fail(400, "node must be an object");
  const withIds = ensureIds(raw as ForgeNode);
  const issues = validateNode(withIds);
  if (issues.length) return fail(422, `invalid node: ${issues[0].path} ${issues[0].problem}`);
  const safe = sanitizeNode(withIds);
  return safe ? { ok: true, data: newIds ? fresh(safe) : safe } : fail(422, "node rejected");
}

import { POLISH } from "@/lib/ast/polish";
export function describeComponents() {
  return Object.values(ELEMENTS).map((e) => ({ type: e.type, label: e.label, container: e.container, defaultProps: e.defaults.props, defaultStyle: { ...e.defaults.style, ...(POLISH[e.type]?.style ?? {}) } }));
}
export function view(p: ApiProject) {
  return { id: p.id, name: p.name, rev: p.rev, updatedAt: p.updatedAt, nodes: countNodes(p.ast), ast: p.ast };
}
/** Light tree for orientation on big projects: ids, types, names and short text only, no styles. */
const outlineNode = (n: ForgeNode): Record<string, unknown> => ({ id: n.id, type: n.type, name: n.name, ...(n.props.text ? { text: n.props.text.slice(0, 60) } : {}), children: n.children.map(outlineNode) });
export function viewOutline(p: ApiProject) {
  return { id: p.id, name: p.name, rev: p.rev, updatedAt: p.updatedAt, nodes: countNodes(p.ast), outline: outlineNode(p.ast) };
}
/** Replace the node with the given id by fn(node) inside a cloned tree. */
function editNode(root: ForgeNode, id: string, fn: (n: ForgeNode) => ForgeNode): ForgeNode {
  return root.id === id ? fn(root) : { ...root, children: root.children.map((c) => editNode(c, id, fn)) };
}
/** First descendant (or self) matching pred, depth-first. */
function findDesc(n: ForgeNode, pred: (x: ForgeNode) => boolean): ForgeNode | null {
  if (pred(n)) return n;
  for (const c of n.children) { const r = findDesc(c, pred); if (r) return r; }
  return null;
}
/** A catalog template's pickable parts: unwrap single-child wrappers, then the first screen's sections plus the whole screens. */
function templateSections(t: ForgeNode): { home: ForgeNode; screens: ForgeNode[] } {
  let cur = t;
  while (cur.children.length === 1) cur = cur.children[0];
  const screens = cur.children.length > 1 && cur.children.every((c) => /\bscreen\b/i.test(c.name)) ? cur.children : [];
  return { home: screens.length ? screens[0] : cur, screens };
}

type PoolItem = { name: string; kind: "chrome" | "screen" | "section"; node: ForgeNode; screen?: string };
/** Every pickable part of a page: chrome (navigation, footer), whole screens, and the sections inside each screen ("home/Hero"). */
function partsPool(t: ForgeNode): PoolItem[] {
  let top = t;
  while (top.children.length === 1) top = top.children[0];
  const isScreen = (n: ForgeNode) => n.props.view !== undefined || /\bscreen\b/i.test(n.name);
  const holder = [top, ...top.children].find((n) => n.children.length > 1 && n.children.every(isScreen));
  const out: PoolItem[] = [];
  if (!holder) {
    top.children.filter((c) => c.children.length || c.type === "Image").forEach((c) => out.push({ name: c.name, kind: "section", node: c }));
    return out;
  }
  top.children.forEach((c) => { if (c !== holder && (c.children.length || c.type === "Text")) out.push({ name: c.name, kind: "chrome", node: c }); });
  holder.children.forEach((sc) => {
    const short = String(sc.props.view ?? sc.name.replace(/\s*screen\s*$/i, ""));
    out.push({ name: sc.name, kind: "screen", node: sc, screen: short });
    sc.children.filter((c) => c.children.length || c.type === "Image").forEach((c) => out.push({ name: `${short}/${c.name}`, kind: "section", node: c, screen: short }));
  });
  return out;
}
function pickPart(pool: PoolItem[], wanted: string): PoolItem | null {
  const q = wanted.toLowerCase().trim();
  if (/^\d+$/.test(q)) return pool[Number(q)] ?? null;
  return pool.find((x) => x.name.toLowerCase() === q) ?? pool.find((x) => x.kind !== "section" && x.name.toLowerCase().replace(/\s*screen$/, "") === q) ?? pool.find((x) => x.name.toLowerCase().endsWith("/" + q)) ?? pool.find((x) => x.name.toLowerCase().includes(q)) ?? null;
}
/** Template or one of the caller's own projects (projectId + projectKey, or the project being edited). */
async function donorTree(p: ApiProject, a: Record<string, unknown>): Promise<{ ok: true; tree: ForgeNode } | { ok: false; error: string; status: number }> {
  // Where the part comes FROM. A templateId always wins: projectId on an MCP call means the project
  // being edited (the destination), so reading it as a donor made "pull a part from a template into
  // my project" fail with an empty parts list. A donor project is named explicitly instead.
  const tid = typeof a.templateId === "string" ? a.templateId : "";
  if (tid) {
    const t = await buildCatalogTemplate(tid);
    return t ? { ok: true, tree: t } : { ok: false, status: 404, error: `unknown templateId "${tid}": call list_templates` };
  }
  const pid = typeof a.donorProjectId === "string" ? a.donorProjectId : typeof a.projectId === "string" && a.projectId !== p.id ? a.projectId : "";
  if (pid) {
    await hydrate(pid);
    const d = authorize(pid, typeof a.donorProjectKey === "string" ? `Bearer ${a.donorProjectKey}` : typeof a.projectKey === "string" ? `Bearer ${a.projectKey}` : null);
    return d ? { ok: true, tree: d.ast } : { ok: false, status: 403, error: "donor project needs donorProjectId and donorProjectKey" };
  }
  return { ok: false, status: 400, error: "name the source: templateId from list_templates, or donorProjectId with donorProjectKey" };
}
/** The brand text of a page: first text in the navigation, else the first heading-like text. */
function findBrand(root: ForgeNode): string {
  const firstText = (n: ForgeNode): string => { if (n.type === "Text" && typeof n.props.text === "string" && n.props.text.trim() && n.props.go === undefined) return n.props.text; for (const c of n.children) { const r = firstText(c); if (r) return r; } return ""; };
  const logo = findDesc(root, (n) => n.type === "Image" && / logo$/i.test(n.name));
  if (logo) return logo.name.replace(/ logo$/i, "");
  const nav = findDesc(root, (n) => /nav|header/i.test(n.name) && n.children.length > 0);
  return (nav && firstText(nav)) || firstText(root);
}

/** Resolve a node from nodeId, or from within + name (first descendant with that name). */
function pickNode(p: ApiProject, a: Record<string, unknown>): ForgeNode | null {
  const id = typeof a.nodeId === "string" ? a.nodeId : "";
  if (id) return findNode(p.ast, id);
  const within = typeof a.within === "string" ? findNode(p.ast, a.within) : p.ast;
  const name = typeof a.name === "string" ? a.name.toLowerCase() : "";
  if (!within || !name) return null;
  return findDesc(within, (n) => n !== within && n.name.toLowerCase() === name);
}
const textsOf = (n: ForgeNode, out: ForgeNode[] = []): ForgeNode[] => { if (n.type === "Text" && typeof n.props.text === "string") out.push(n); n.children.forEach((c) => textsOf(c, out)); return out; };
/** The brand in a template's navigation is usually an SVG logo image, which no text replace can reach:
 *  swap it for a text mark in the new brand so a rebranded build does not still say the template's name. */
function swapBrandLogos(n: ForgeNode, to: string): ForgeNode {
  const isLogo = n.type === "Image" && (/brandlogos\//i.test(String(n.props.src ?? "")) || /logo$/i.test(n.name));
  if (isLogo) {
    const h = parseFloat(String(n.style.height ?? "")) || 20;
    return {
      ...n,
      type: "Text",
      name: to,
      props: { text: to },
      style: { ...n.style, width: "auto", height: "auto", fontSize: `${Math.max(12, Math.round(h * 0.8))}px`, fontWeight: "600", color: n.style.color ?? "#f2f2f4" },
    };
  }
  return { ...n, children: n.children.map((c) => swapBrandLogos(c, to)) };
}

export function replaceAst(p: ApiProject, raw: unknown): Result {
  const c = clean(raw);
  if (!c.ok) return c;
  snapshot(p.id);
  const next = writeProject(p.id, (x) => { x.ast = c.data; });
  if (next) markActivity(p.id, next.ast.id, "replace");
  return next ? { ok: true, data: view(next) } : fail(404, "not found");
}
export function addNode(p: ApiProject, parentId: string | undefined, raw: unknown, index?: number): Result {
  const c = clean(raw, true);
  if (!c.ok) return c;
  const target = parentId ?? p.ast.id;
  const parent = findNode(p.ast, target);
  if (!parent) return fail(404, `parent ${target} not found`);
  if (!canContain(parent.type)) return fail(422, `${parent.type} cannot contain children`);
  let id = c.data.id;
  const next = writeProject(p.id, (x) => { x.ast = insertChild(x.ast, target, c.data, index); });
  if (next) markActivity(p.id, id, "add");
  return next ? { ok: true, data: { id, rev: next.rev, nodes: countNodes(next.ast) } } : fail(404, "not found");
}
export function patchNode(p: ApiProject, nodeId: string, patch: { name?: string; props?: Record<string, string>; style?: Record<string, string> }): Result {
  if (!findNode(p.ast, nodeId)) return fail(404, `node ${nodeId} not found`);
  const candidate = (n: ForgeNode): ForgeNode => ({ ...n, name: patch.name ?? n.name, props: { ...n.props, ...(patch.props ?? {}) }, style: { ...n.style, ...(patch.style ?? {}) } });
  const probe = candidate(findNode(p.ast, nodeId)!);
  const issues = validateNode({ ...probe, children: [] });
  if (issues.length) return fail(422, `invalid patch: ${issues[0].path} ${issues[0].problem}`);
  const next = writeProject(p.id, (x) => {
    x.ast = updateNode(x.ast, nodeId, (n) => {
      const merged = candidate(n);
      const safe = sanitizeNode({ ...merged, children: [] });
      return safe ? { ...merged, props: safe.props, style: safe.style } : n;
    });
  });
  if (next) markActivity(p.id, nodeId, "edit");
  return next ? { ok: true, data: { id: nodeId, rev: next.rev, nodes: countNodes(next.ast) } } : fail(404, "not found");
}
export function deleteNode(p: ApiProject, nodeId: string): Result {
  if (nodeId === p.ast.id) return fail(422, "cannot delete the page root");
  if (!findNode(p.ast, nodeId)) return fail(404, `node ${nodeId} not found`);
  snapshot(p.id);
  const next = writeProject(p.id, (x) => { x.ast = removeNode(x.ast, nodeId); });
  if (next) markActivity(p.id, p.ast.id, "remove");
  return next ? { ok: true, data: { id: nodeId, rev: next.rev, nodes: countNodes(next.ast) } } : fail(404, "not found");
}
export function exportFiles(p: ApiProject) {
  const codeFiles = sanitizeProjectCodeFiles(p.codeFiles ?? {});
  if (!codeFiles) throw new Error("stored project Code files failed validation; export was stopped to avoid silently omitting user data");
  return applyCodeOverrides(generateProjectFiles({ id: p.id, name: p.name, ast: p.ast }), codeFiles.files);
}

import { restyleToBase, rethemeTo, roles } from "./restyle";
import { buildPlatform, tintBlock, applyFont, applyRadius, FONT_SETS, PALETTES, type PlatformParams } from "@/lib/ast/platform-kit";
/** Replace the project with a complete site. When the caller passes a prepared subject site, that is the page; otherwise the kit platform is built as before. */
export function applyPlatform(p: ApiProject, raw: unknown, prepared?: { ast: ForgeNode } | null): Result {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : undefined);
  const list = <T,>(v: unknown, f: (x: Record<string, unknown>) => T | null, n: number): T[] | undefined => Array.isArray(v) ? v.slice(0, n).map((x) => (x && typeof x === "object" ? f(x as Record<string, unknown>) : null)).filter((x): x is T => x !== null) : undefined;
  const name = str(a.name, 40);
  if (!name) return fail(400, "name is required (the product name)");
  const params: PlatformParams = {
    name, tagline: str(a.tagline, 120), description: str(a.description, 220), accent: str(a.accent, 7),
    mode: a.mode === "light" || a.mode === "dark" ? a.mode : undefined,
    hero: a.hero === "split" || a.hero === "center" ? a.hero : undefined,
    font: typeof a.font === "string" && a.font in FONT_SETS ? (a.font as PlatformParams["font"]) : undefined,
    radius: a.radius === "sharp" || a.radius === "soft" || a.radius === "round" ? a.radius : undefined,
    look: typeof a.look === "string" && ["editorial", "studio", "terminal", "friendly", "bold"].includes(a.look) ? (a.look as PlatformParams["look"]) : undefined,
    features_layout: a.features_layout === "cards" || a.features_layout === "rows" || a.features_layout === "bento" ? a.features_layout : undefined,
    quotes_layout: a.quotes_layout === "grid" || a.quotes_layout === "feature" ? a.quotes_layout : undefined,
    hero_style: a.hero_style === "glow" || a.hero_style === "plain" || a.hero_style === "left" ? a.hero_style : undefined,
    density: a.density === "compact" || a.density === "normal" || a.density === "airy" ? a.density : undefined,
    palette: typeof a.palette === "string" && a.palette in PALETTES ? a.palette : undefined,
    tone: typeof a.tone === "string" && ["plain", "playful", "formal", "bold", "editorial", "technical"].includes(a.tone) ? (a.tone as PlatformParams["tone"]) : undefined,
    hero_visual: a.hero_visual === "window" || a.hero_visual === "none" ? a.hero_visual : undefined,
    layout: Array.isArray(a.layout) ? a.layout.map((x) => String(x)).slice(0, 12) : undefined,
    industry: typeof a.industry === "string" && ["auto", "saas", "restaurant", "store", "devtool"].includes(a.industry) ? (a.industry as PlatformParams["industry"]) : undefined,
    images: Array.isArray(a.images) ? a.images.slice(0, 10).map((x) => String(x).slice(0, 400)) : undefined,
    items: list(a.items, (x) => (str(x.title, 60) && str(x.body, 160) ? { title: str(x.title, 60)!, body: str(x.body, 160)!, price: str(x.price, 16) } : null), 12),
    logos: Array.isArray(a.logos) ? a.logos.slice(0, 5).map((x) => String(x).slice(0, 24)) : undefined,
    projects: Array.isArray(a.projects) ? a.projects.slice(0, 6).map((x) => String(x).slice(0, 40)) : undefined,
    features: list(a.features, (x) => (str(x.title, 40) && str(x.body, 160) ? { title: str(x.title, 40)!, body: str(x.body, 160)! } : null), 3),
    stats: list(a.stats, (x) => (str(x.value, 12) && str(x.label, 24) ? { value: str(x.value, 12)!, label: str(x.label, 24)! } : null), 4),
    testimonials: list(a.testimonials, (x) => (str(x.name, 30) && str(x.role, 30) && str(x.quote, 140) ? { name: str(x.name, 30)!, role: str(x.role, 30)!, quote: str(x.quote, 140)! } : null), 3),
    plans: list(a.plans, (x) => (str(x.name, 20) && str(x.price, 12) ? { name: str(x.name, 20)!, price: str(x.price, 12)!, per: str(x.per, 30), features: Array.isArray(x.features) ? x.features.slice(0, 3).map((f) => String(f).slice(0, 40)) : [] } : null), 3),
  };
  const built = prepared ? prepared.ast : buildPlatform(params);
  const res = replaceAst(p, built);
  // Record the palette the platform was built with as the project's theme. Without this the built
  // styles carry hexes the theme does not know, so set_theme reported success and repainted nothing.
  const pal = PALETTES[String((built.props as Record<string, unknown>).kitPalette ?? "")];
  if (res.ok && pal) {
    // The accent the page actually paints, not the one that was asked for: a donor template can keep
    // its own accent hex, and then a theme token holding the requested colour matches nothing and
    // set_theme repaints nothing. Take the first colour in the tree that is not a palette structure.
    const structural = new Set([pal.bg, pal.surface, pal.alt, pal.border, pal.text, pal.soft, pal.muted, "#FFFFFF", "#0A0A0C", "#000000"].map((c) => c.toUpperCase()));
    const asked = /^#[0-9a-fA-F]{6}$/.test(params.accent ?? "") ? params.accent!.toUpperCase() : "";
    const seen = collectColors(built, 24).map((c) => c.toUpperCase());
    const painted = (asked && seen.includes(asked) ? asked : seen.find((c) => !structural.has(c))) ?? "";
    const accent = painted ?? (/^#[0-9a-fA-F]{6}$/.test(params.accent ?? "") ? params.accent!.toUpperCase() : pal.accent);
    writeProject(p.id, (x) => {
      const prev = { ...DEFAULT_THEME, ...(x.theme ?? {}) } as ForgeTheme;
      x.theme = { canvas: pal.bg, surface: pal.surface, surfaceAlt: pal.alt, border: pal.border, text: pal.text, muted: pal.muted, accent, accentText: pal.mode === "dark" ? "#0a0a0d" : "#ffffff", font: prev.font, radius: prev.radius } as unknown as Record<string, string>;
    });
  }
  // A generated site carries its own colours, so the theme is read off the page it just painted.
  // Without this the project theme keeps defaults and set_theme has nothing to repaint.
  if (res.ok && !pal && prepared) {
    const seen = collectColors(built, 32).map((c) => c.toUpperCase());
    const neutral = (h: string) => {
      const r = parseInt(h.slice(1, 3), 16);
      const g = parseInt(h.slice(3, 5), 16);
      const b = parseInt(h.slice(5, 7), 16);
      return Math.max(r, g, b) - Math.min(r, g, b) < 18;
    };
    const accent = seen.find((c) => /^#[0-9A-F]{6}$/.test(c) && !neutral(c)) ?? "#5b5bd6";
    writeProject(p.id, (x) => {
      const prev = { ...DEFAULT_THEME, ...(x.theme ?? {}) } as ForgeTheme;
      x.theme = { ...prev, accent, accentText: "#ffffff" } as unknown as Record<string, string>;
    });
  }
  return res;
}

import { moveNode, cloneWithNewIds, recolorAll, replaceTextAll, moveSibling, findParent, collectColors, buildChartBars, buildTableChildren, shadeHex, hexA, gradientCss } from "@/lib/ast/ops";
import { PRESETS } from "@/lib/ast/library";
import { FONTS } from "@/lib/ast/fonts";
import { CHARS2D, charNode } from "@/lib/ast/characters";
import { PACKS, PLUSH, packNode, plushNode } from "@/lib/ast/mascotPacks";
import { DEFAULT_THEME, adoptPart, retoken, type ForgeTheme } from "@/lib/ast/theme";
import { groupNodes, ungroupNode } from "@/lib/ast/group";
import { pieceKinds, listPieces, buildPiece } from "./piecesServer";
import { redoProject, undoProject } from "./store";
import { TEMPLATE_CATALOG } from "@/lib/ast/templates/catalog";
import { buildCatalogTemplate } from "@/lib/ast/templates/loaders";
import { ICONS } from "@/lib/ast/icons";

export const listBlocks = () => PRESETS.map((b) => ({ id: b.id, label: b.label, group: b.group }));
export const listTemplates = (query?: string, category?: string, opts: { limit?: number; offset?: number; sections?: boolean } = {}) => {
  const q = (query ?? "").toLowerCase().trim();
  const all = TEMPLATE_CATALOG.filter((t) => (!category || t.category === category) && (!q || `${t.name} ${t.categoryLabel} ${(t as { blurb?: string }).blurb ?? ""}`.toLowerCase().includes(q)));
  const limit = Math.min(Math.max(Number(opts.limit ?? 40), 1), 100);
  const offset = Math.max(Number(opts.offset ?? 0), 0);
  const page = all.slice(offset, offset + limit);
  const counts = new Map<string, { id: string; label: string; count: number }>();
  for (const t of TEMPLATE_CATALOG) { const c = counts.get(t.category) ?? { id: t.category, label: t.categoryLabel, count: 0 }; c.count++; counts.set(t.category, c); }
  return {
    total: all.length, offset, limit, returned: page.length, nextOffset: offset + page.length < all.length ? offset + page.length : null,
    categories: [...counts.values()].sort((a, b) => b.count - a.count),
    templates: page.map((t) => ({ id: t.id, name: t.name, category: t.category, categoryLabel: t.categoryLabel, blurb: (t as { blurb?: string }).blurb ?? "", archetype: (t as { archetype?: string }).archetype ?? "landing", ...(opts.sections ? { sections: templateSectionNames(t.id) } : {}) })),
    how: "Pick a template, then call list_template_sections {templateId} to see its parts, then add_template_section or pull_part to copy one into your project. Page with offset, filter with query and category.",
  };
};
/** Section names of a template, cheap enough to inline in a listing: the parts an agent can pull. */
const sectionCache = new Map<string, string[]>();
const templateSectionNames = (templateId: string): string[] => {
  const hit = sectionCache.get(templateId);
  if (hit) return hit;
  try {
    const t = buildCatalogTemplate(templateId) as unknown as ForgeNode | null;
    if (!t) return [];
    const names = partsPool(t).map((x) => x.name).filter((n) => !/^item-(?!0\b)\d+/.test(n));
    const uniq = [...new Set(names)];
    sectionCache.set(templateId, uniq);
    return uniq;
  } catch { return []; }
};
/** Parts of one library template for a caller that holds no project: the same answer list_template_sections gives. */
export const publicTemplateSections = async (templateId: string) => {
  const t = await buildCatalogTemplate(templateId);
  if (!t) return null;
  const pool = partsPool(t as unknown as ForgeNode);
  return {
    templateId,
    parts: pool.map((x, i) => ({ index: i, name: x.name, kind: x.kind, type: x.node.type, nodes: countNodes(x.node) })).filter((x) => !/^item-(?!0\b)\d+/.test(x.name)),
    note: "item-1, item-2... screens repeat item-0; address them by name",
  };
};

/** What the library holds, in one small answer: categories, counts and a sample of ids per category. */
export const libraryIndex = () => {
  const by = new Map<string, { id: string; label: string; count: number; sample: string[] }>();
  for (const t of TEMPLATE_CATALOG) {
    const c = by.get(t.category) ?? { id: t.category, label: t.categoryLabel, count: 0, sample: [] };
    c.count++; if (c.sample.length < 6) c.sample.push(`${t.id} (${t.name})`);
    by.set(t.category, c);
  }
  return { templates: TEMPLATE_CATALOG.length, categories: [...by.values()].sort((a, b) => b.count - a.count), how: "list_templates {query, category, limit, offset, sections:true} pages through them; list_template_sections {templateId} shows one template's parts; add_template_section or pull_part copies a part into your project." };
};
export const listIcons = () => ICONS.map((i) => i.id);

/** Editor operations as commands: every one is a drag, click or panel action a person can do in the editor. */
const x0 = (v: unknown) => (typeof v === "string" ? v : "soft");
export async function runOp(p: ApiProject, op: string, raw: Record<string, unknown>): Promise<Result> {
  p = getProject(p.id) ?? p; // always read the live tree: earlier ops in a batch may have replaced it
  // pull_part is the agent-facing name for copying one part: same engine, plainer arguments.
  let a = raw;
  if (op === "pull_part") {
    op = "add_template_section";
    a = { ...raw, ...(raw.part !== undefined && raw.section === undefined ? { section: raw.part } : {}), ...(raw.into !== undefined && raw.intoScreen === undefined ? { intoScreen: raw.into } : {}) };
  }
  const s = (k: string) => (typeof a[k] === "string" ? (a[k] as string) : "");
  const done = (next: { rev: number; ast: ForgeNode } | null, extra: Record<string, unknown> = {}): Result => next ? { ok: true, data: { rev: next.rev, nodes: countNodes(next.ast), ...extra } } : fail(404, "not found");
  switch (op) {
    case "retheme": {
      const hex = (k: string) => (/^#[0-9a-fA-F]{6}$/.test(s(k)) ? s(k) : "");
      if (!hex("bg") || !hex("text") || !hex("accent")) return fail(400, "bg, text and accent are required as #rrggbb");
      snapshot(p.id);
      return done(writeProject(p.id, (x) => { x.ast = rethemeTo(x.ast, { bg: s("bg"), text: s("text"), accent: s("accent"), font: s("font") || undefined, radius: s("radius") || undefined }); }));
    }
    case "find_nodes": {
      const root = typeof a.nodeId === "string" && a.nodeId ? findNode(p.ast, a.nodeId) : p.ast;
      if (!root) return fail(404, "nodeId not found");
      const nm = s("name").toLowerCase(), ty = s("type"), tx = s("text").toLowerCase();
      const out: { id: string; name: string; type: string; text?: string; children: number }[] = [];
      const walk = (n: ForgeNode) => { if (out.length < 60 && n !== root && (!nm || n.name.toLowerCase().includes(nm)) && (!ty || n.type === ty) && (!tx || String(n.props.text ?? "").toLowerCase().includes(tx))) out.push({ id: n.id, name: n.name, type: n.type, ...(n.props.text ? { text: n.props.text.slice(0, 50) } : {}), children: n.children.length }); n.children.forEach(walk); };
      walk(root);
      return { ok: true, data: { count: out.length, nodes: out } };
    }
    case "patch_node": {
      const n = pickNode(p, a);
      if (!n) return fail(404, "node not found");
      return patchNode(p, n.id, { name: typeof a.newName === "string" ? a.newName : undefined, props: (a.props as Record<string, string>) ?? undefined, style: (a.style as Record<string, string>) ?? undefined });
    }
    case "delete_node": {
      const n = pickNode(p, a);
      if (!n) return fail(404, "node not found");
      return deleteNode(p, n.id);
    }
    case "set_texts": {
      // Set the Text nodes under a node in reading order. null keeps the existing text.
      const n = pickNode(p, a);
      if (!n) return fail(404, "node not found: pass nodeId, or within + name");
      const list = Array.isArray(a.texts) ? (a.texts as unknown[]) : [];
      const ts = textsOf(n);
      const byId = new Map<string, string>();
      list.forEach((v, i) => { if (typeof v === "string" && ts[i]) byId.set(ts[i].id, v); });
      const fix = (x: ForgeNode): ForgeNode => ({ ...x, props: byId.has(x.id) ? { ...x.props, text: byId.get(x.id)! } : x.props, children: x.children.map(fix) });
      snapshot(p.id);
      return done(writeProject(p.id, (x) => { x.ast = editNode(x.ast, n.id, fix); }), { set: byId.size, of: ts.length });
    }
    case "fill_rows": {
      // Table made of rows: first child is the header, the rest are data rows. Extra rows clone the last one.
      const n = pickNode(p, a);
      if (!n || n.children.length < 2) return fail(404, "table node not found (needs a header row and a data row)");
      const rows = Array.isArray(a.rows) ? (a.rows as unknown[][]).slice(0, 60) : [];
      if (!rows.length) return fail(400, "rows is required: [[cell, ...], ...]");
      const head = Array.isArray(a.head) ? (a.head as unknown[]).map(String) : null;
      const setCells = (row: ForgeNode, cells: unknown[]): ForgeNode => {
        const ts = textsOf(row); const m = new Map<string, string>();
        cells.forEach((v, i) => { if (ts[i] && v !== null && v !== undefined) m.set(ts[i].id, String(v)); });
        const fix = (x: ForgeNode): ForgeNode => ({ ...x, props: m.has(x.id) ? { ...x.props, text: m.get(x.id)! } : x.props, children: x.children.map(fix) });
        return { ...fix(row), name: String(cells[0] ?? row.name) };
      };
      const [h, ...body] = n.children;
      const tpl = body[body.length - 1];
      const nextRows = rows.map((cells, i) => setCells(i < body.length ? body[i] : cloneWithNewIds(tpl), cells));
      const newHead = head ? setCells(h, head) : h;
      snapshot(p.id);
      return done(writeProject(p.id, (x) => { x.ast = editNode(x.ast, n.id, (t) => ({ ...t, children: [newHead, ...nextRows] })); }), { rows: nextRows.length });
    }
    case "set_nav": {
      // Wire a sidebar/nav list: items {label: view}, and mark `active`. Rows keep their look; the active one gets the highlighted style.
      const n = pickNode(p, a);
      if (!n) return fail(404, "nav node not found");
      const items = (a.items && typeof a.items === "object" ? a.items : {}) as Record<string, string>;
      const active = s("active").toLowerCase();
      const rowsN = n.children.filter((c) => textsOf(c).length && Object.keys(items).some((k) => textsOf(c).some((t) => t.props.text === k)));
      const sig = (c: ForgeNode) => JSON.stringify(c.style);
      const counts = new Map<string, number>(); rowsN.forEach((c) => counts.set(sig(c), (counts.get(sig(c)) ?? 0) + 1));
      const normal = [...counts.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];
      const act = [...counts.entries()].find(([k, v]) => k !== normal && v === 1)?.[0];
      const normalNode = rowsN.find((c) => sig(c) === normal), actNode = rowsN.find((c) => sig(c) === act);
      const fix = (c: ForgeNode): ForgeNode => {
        const lab = textsOf(c).find((t) => t.props.text in items);
        if (!lab) return c;
        const isActive = lab.props.text.toLowerCase() === active;
        const tpl = isActive ? actNode ?? c : normalNode ?? c;
        const sw = (x: ForgeNode): ForgeNode => x.type === "Text" && x.props.text === lab.props.text ? { ...x, props: { ...x.props, go: items[lab.props.text] } } : { ...x, children: x.children.map(sw) };
        const withGo = sw(c);
        const restyleKids = (x: ForgeNode, t: ForgeNode): ForgeNode => ({ ...x, style: t.style, children: x.children.map((k, i) => (t.children[i] && t.children[i].type === k.type ? restyleKids(k, t.children[i]) : k)).map((k) => k) });
        const styled = tpl === c ? withGo : { ...restyleKids(withGo, tpl) };
        const keepText = (x: ForgeNode, orig: ForgeNode): ForgeNode => ({ ...x, props: x.type === "Text" || x.type === "Icon" ? { ...x.props, ...orig.props, ...(x.type === "Text" ? { go: orig.props.go ?? x.props.go } : {}) } : x.props, children: x.children.map((k, i) => (orig.children[i] ? keepText(k, orig.children[i]) : k)) });
        return keepText(styled, withGo);
      };
      snapshot(p.id);
      return done(writeProject(p.id, (x) => { x.ast = editNode(x.ast, n.id, (t) => ({ ...t, children: t.children.map(fix) })); }), { wired: rowsN.length });
    }
    case "list_blocks": return { ok: true, data: listBlocks() };
    case "list_templates": return { ok: true, data: listTemplates(s("query"), s("category"), { limit: typeof a.limit === "number" ? a.limit : undefined, offset: typeof a.offset === "number" ? a.offset : undefined, sections: a.sections === true }) };
    case "library_index": return { ok: true, data: libraryIndex() };
    case "list_icons": return { ok: true, data: listIcons() };
    case "list_texts": {
      const sf = s("screen").toLowerCase();
      const texts: { id: string; name: string; text: string; screen: string }[] = [];
      const visit = (n: ForgeNode, screen: string) => {
        if (typeof n.props.text === "string" && n.props.text) texts.push({ id: n.id, name: n.name, text: n.props.text, screen });
        n.children.forEach((c) => visit(c, screen));
      };
      if (p.ast.children.length) p.ast.children.forEach((c) => visit(c, String(c.props.view ?? c.name ?? "")));
      else visit(p.ast, String(p.ast.props.view ?? ""));
      const filtered = sf ? texts.filter((x) => x.screen.toLowerCase() === sf) : texts;
      return { ok: true, data: { count: filtered.length, texts: filtered.slice(0, 500) } };
    }
    case "apply_ops": {
      const ops = Array.isArray(a.ops) ? (a.ops as Record<string, unknown>[]).slice(0, 50) : [];
      if (!ops.length) return fail(400, "ops array is required (max 50 commands)");
      inBatch = true; storeSnapshot(p.id); beginBatch(p.id);
      const results: Record<string, unknown>[] = [];
      try {
        for (let i = 0; i < ops.length; i++) {
          const o = ops[i] ?? {};
          const name = String(o.op ?? "");
          if (name === "apply_ops") { results.push({ index: i, op: name, ok: false, error: "apply_ops cannot nest" }); break; }
          const r = await runOp(p, name, o);
          results.push(r.ok ? { index: i, op: name, ok: true, data: r.data } : { index: i, op: name, ok: false, error: r.error });
          if (!r.ok) break;
        }
      } finally { inBatch = false; await endBatch(p.id); }
      const applied = results.filter((r) => r.ok).length;
      return { ok: true, data: { applied, failed: results.length - applied, stoppedAt: results.length < ops.length ? results.length : undefined, results } };
    }
    case "add_block": {
      const b = PRESETS.find((x) => x.id === s("blockId"));
      if (!b) return fail(404, "unknown blockId: call list_blocks");
      return addNode(p, s("parentId") || undefined, tintBlock(b.build(), p.ast), typeof a.index === "number" ? a.index : undefined);
    }
    case "use_template": {
      const t = await buildCatalogTemplate(s("templateId"));
      if (!t) return fail(404, "unknown templateId: call list_templates");
      const r = replaceAst(p, t);
      if (r.ok && a.full !== true) { const d = r.data as { id: string; rev: number; nodes: number }; return { ok: true, data: { id: d.id, rev: d.rev, nodes: d.nodes } }; }
      return r;
    }
    case "compose": {
      // One-shot build from existing parts: base template, then sections/screens copied from other templates, then text and color swaps.
      const base = s("base");
      const parts = Array.isArray(a.parts) ? (a.parts as Record<string, unknown>[]).slice(0, 40) : [];
      if (!base && !parts.length) return fail(400, "compose needs base (templateId) and/or parts [{templateId, section}]");
      const log: Record<string, unknown>[] = [];
      const wasBatch = inBatch; inBatch = true; storeSnapshot(p.id); beginBatch(p.id);
      try {
        if (base) { const r = await runOp(p, "use_template", { templateId: base }); if (!r.ok) return fail(r.status, `base: ${r.error}`); }
        for (let i = 0; i < parts.length; i++) {
          const pt = parts[i] ?? {};
          const r = await runOp(p, "add_template_section", pt);
          log.push(r.ok ? { part: i, ok: true, id: (r.data as { id?: string }).id } : { part: i, ok: false, error: r.error });
        }
        if (s("brand")) await runOp(p, "rebrand", { name: s("brand"), from: s("brandFrom") });
        const reps = Array.isArray(a.replace) ? (a.replace as Record<string, unknown>[]).slice(0, 100) : [];
        let replaced = 0;
        for (const rp of reps) { const r = await runOp(p, "replace_text", { find: rp.find, replace: rp.replace, whole: rp.whole, preserve_case: rp.preserve_case }); if (r.ok) replaced += Number((r.data as { replaced?: number }).replaced ?? 0); }
        const cols = Array.isArray(a.recolor) ? (a.recolor as Record<string, unknown>[]).slice(0, 50) : [];
        for (const c of cols) await runOp(p, "recolor", { from: c.from, to: c.to });
      } finally { inBatch = wasBatch; await endBatch(p.id); }
      const cur = getProject(p.id);
      return { ok: true, data: { id: p.id, rev: cur?.rev, nodes: cur ? countNodes(cur.ast) : 0, screens: cur ? cur.ast.children.map((c) => ({ id: c.id, name: c.name })) : [], parts: log, failed: log.filter((l) => !l.ok).length } };
    }
    case "list_template_sections": {
      const d = await donorTree(p, a);
      if (!d.ok) return fail(d.status, d.error);
      const pool = partsPool(d.tree);
      return { ok: true, data: { templateId: s("templateId") || undefined, projectId: s("projectId") || undefined, parts: pool.map((x, i) => ({ index: i, name: x.name, kind: x.kind, type: x.node.type, nodes: countNodes(x.node) })).filter((x) => !/^item-(?!0\b)\d+/.test(x.name)), note: "item-1, item-2... screens repeat item-0; address them by name" } };
    }
    case "add_template_section": {
      const d = await donorTree(p, a);
      if (!d.ok) return fail(d.status, d.error);
      const wanted = typeof a.section === "number" ? String(a.section) : s("section");
      const pool = partsPool(d.tree);
      if (!wanted) return addNode(p, s("parentId") || undefined, d.tree, typeof a.index === "number" ? a.index : undefined);
      const sec = pickPart(pool, wanted);
      if (!sec) return fail(404, `no part matching "${wanted}". Parts: ${pool.map((x) => x.name).join(" | ")}`);
      let node = a.restyle === false ? sec.node : restyleToBase(sec.node, d.tree, p.ast);
      // Where it lands: explicit parentId, else screens go beside the existing screens, sections go inside intoScreen (or the home screen), chrome goes to the page root.
      const mine = partsPool(p.ast);
      const holder = mine.find((x) => x.kind === "screen");
      const container = holder ? findParent(p.ast, holder.node.id) : null;
      let parentId = s("parentId"); let index = typeof a.index === "number" ? a.index : undefined;
      if (sec.kind === "screen") {
        const view = s("as") || String(sec.node.props.view ?? sec.screen ?? sec.name);
        const taken = new Set(mine.filter((x) => x.kind === "screen").map((x) => String(x.node.props.view ?? "")));
        const v = taken.has(view) ? `${view}-${taken.size + 1}` : view;
        node = { ...node, name: `${v} screen`, props: { ...node.props, view: v } };
        if (!parentId && container) parentId = container.id;
        if (s("link")) {
          // New nav link: lives in the nav's links row (or the nav itself), styled like the existing links.
          const nav = findDesc(p.ast, (n) => /nav|header/i.test(n.name) && n.children.length > 0);
          const row = nav ? findDesc(nav, (n) => /links?$/i.test(n.name) && n.type !== "Text") ?? findDesc(nav, (n) => n.children.some((c) => c.type === "Text" && typeof c.props.go === "string")) ?? nav : null;
          const sample = nav ? findDesc(nav, (n) => n.type === "Text" && typeof n.props.go === "string") : null;
          if (row) {
            const base: ForgeNode = sample ? { ...sample, props: { ...sample.props } } : { id: "lnk", type: "Text", name: s("link"), props: {}, style: { fontSize: "15px", fontWeight: "500", color: roles(p.ast).text }, children: [] };
            const l = cloneWithNewIds({ ...base, name: s("link"), props: { ...base.props, text: s("link"), go: v } });
            writeProject(p.id, (x) => { x.ast = insertChild(x.ast, row.id, l); });
          }
        }
      } else if (sec.kind === "section" && !parentId) {
        const into = (s("intoScreen") || "home").toLowerCase();
        const tgt = mine.find((x) => x.kind === "screen" && (x.screen ?? "").toLowerCase() === into) ?? holder;
        if (tgt) parentId = tgt.node.id;
      } else if (sec.kind === "chrome" && !parentId) {
        const fresh = sec.node.name.toLowerCase();
        const same = mine.find((x) => x.kind === "chrome" && x.name.toLowerCase() === fresh);
        if (same && !index) { // swap chrome in place (nav or footer from another donor)
          const r = writeProject(p.id, (x) => { x.ast = editNode(x.ast, same.node.id, () => ({ ...node, id: same.node.id })); });
          return r ? { ok: true, data: { id: same.node.id, rev: r.rev, nodes: countNodes(r.ast), replaced: same.name } } : fail(404, "not found");
        }
      }
      return addNode(p, parentId || undefined, node, index);
    }
    case "rebrand": {
      const to = s("name");
      if (!to) return fail(400, "name is required");
      const from = s("from") || findBrand(p.ast);
      if (!from) return fail(404, "no brand text found: pass from");
      snapshot(p.id);
      let count = 0;
      const next = writeProject(p.id, (x) => { const r = replaceTextAll(x.ast, from, to, { whole: false, preserveCase: true }); x.ast = swapBrandLogos(r.ast, to); count = r.count; });
      return done(next, { from, to, replaced: count });
    }
    case "move_node": {
      const id = s("nodeId"), parent = s("parentId");
      const n = findNode(p.ast, id), par = findNode(p.ast, parent);
      if (!n || !par) return fail(404, "nodeId or parentId not found");
      if (id === p.ast.id) return fail(422, "cannot move the page root");
      if (!canContain(par.type)) return fail(422, `${par.type} cannot contain children`);
      if (id === parent || findNode(n, parent)) return fail(422, "cannot move a node into itself");
      snapshot(p.id);
      return done(writeProject(p.id, (x) => { x.ast = moveNode(x.ast, id, parent, typeof a.index === "number" ? a.index : undefined); }));
    }
    case "reorder_node": {
      const id = s("nodeId"); const dir = a.direction === "up" ? -1 : a.direction === "down" ? 1 : 0;
      if (!findNode(p.ast, id) || !findParent(p.ast, id)) return fail(404, "nodeId not found or is the root");
      if (!dir) return fail(400, "direction must be up or down");
      return done(writeProject(p.id, (x) => { x.ast = moveSibling(x.ast, id, dir as -1 | 1); }));
    }
    case "duplicate_node": {
      const id = s("nodeId"); const n = findNode(p.ast, id); const par = findParent(p.ast, id);
      if (!n || !par) return fail(404, "nodeId not found or is the root");
      let copy = cloneWithNewIds(n);
      if (s("view")) copy = { ...copy, name: s("newName") || `${s("view")} screen`, props: { ...copy.props, view: s("view") } };
      else if (s("newName")) copy = { ...copy, name: s("newName") };
      const idx = par.children.findIndex((c) => c.id === id) + 1;
      return done(writeProject(p.id, (x) => { x.ast = insertChild(x.ast, par.id, copy, idx); }), { id: copy.id });
    }
    case "swap_nodes": {
      const A = s("nodeA"), B = s("nodeB");
      const na = findNode(p.ast, A), nb = findNode(p.ast, B), pa = findParent(p.ast, A), pb = findParent(p.ast, B);
      if (!na || !nb || !pa || !pb) return fail(404, "nodeA or nodeB not found (or is the root)");
      if (findNode(na, B) || findNode(nb, A)) return fail(422, "cannot swap a node with its own ancestor or descendant");
      snapshot(p.id);
      const swap = (n: ForgeNode): ForgeNode => n.id === A ? nb : n.id === B ? na : { ...n, children: n.children.map(swap) };
      return done(writeProject(p.id, (x) => { x.ast = swap(x.ast); }));
    }
    case "recolor": {
      if (!/^#[0-9a-fA-F]{3,8}$/.test(s("from")) || !/^#[0-9a-fA-F]{3,8}$/.test(s("to"))) return fail(400, "from and to must be hex colors like #112233");
      const scope = s("nodeId");
      if (scope && !findNode(p.ast, scope)) return fail(404, "nodeId not found");
      snapshot(p.id);
      return done(writeProject(p.id, (x) => { x.ast = scope ? updateNode(x.ast, scope, (n) => recolorAll(n, s("from"), s("to"))) : recolorAll(x.ast, s("from"), s("to")); }));
    }
    case "replace_text": {
      if (!s("find")) return fail(400, "find is required");
      const scope = s("nodeId");
      if (scope && !findNode(p.ast, scope)) return fail(404, "nodeId not found");
      const opts = { whole: a.whole === true, preserveCase: a.preserve_case === true };
      let count = 0; snapshot(p.id);
      const next = writeProject(p.id, (x) => {
        if (!scope) { const r = replaceTextAll(x.ast, s("find"), s("replace"), opts); x.ast = r.ast; count = r.count; return; }
        const fix = (n: ForgeNode): ForgeNode => { if (n.id === scope) { const r = replaceTextAll(n, s("find"), s("replace"), opts); count = r.count; return r.ast; } return { ...n, children: n.children.map(fix) }; };
        x.ast = fix(x.ast);
      });
      return done(next, { replaced: count });
    }
    case "set_chart_data": {
      const id = s("nodeId");
      if (!id) return fail(400, "nodeId is required");
      if (!findNode(p.ast, id)) return fail(404, "nodeId not found");
      const vals = Array.isArray(a.values) ? (a.values as unknown[]).map((v) => Number(v)).filter((v) => Number.isFinite(v)) : [];
      if (vals.length < 2 || vals.length > 24) return fail(400, "values must be an array of 2 to 24 numbers");
      const target = findNode(p.ast, id);
      if (!target) return fail(404, "nodeId not found");
      const barsRow = findDesc(target, (x) => /bars/i.test(x.name) && x.children.length >= 2) ?? findDesc(target, (x) => x.type === "Row" && x.children.length >= 2 && x.children.every((c) => c.type === "Box"));
      if (!barsRow) return fail(404, "no bar row found under nodeId: add the Chart block first");
      snapshot(p.id);
      const next = writeProject(p.id, (x) => {
        x.ast = editNode(x.ast, barsRow.id, (row) => ({ ...row, children: buildChartBars(row, vals, () => uid("n")) }));
      });
      return done(next, { bars: vals.length });
    }
    case "set_table_rows": {
      const id = s("nodeId");
      if (!id) return fail(400, "nodeId is required");
      if (!findNode(p.ast, id)) return fail(404, "nodeId not found");
      const rows = Array.isArray(a.rows) ? (a.rows as unknown[][]) : null;
      if (!rows || !rows.length || rows.some((r) => !Array.isArray(r) || !r.length)) return fail(400, "rows must be a non-empty array of arrays of cell values");
      if (rows.length > 50) return fail(400, "max 50 rows");
      const target = findNode(p.ast, id);
      if (!target) return fail(404, "nodeId not found");
      const table = findDesc(target, (x) => x.type === "Card" && /table/i.test(x.name) && x.children.length >= 2);
      if (!table) return fail(404, "no data table found under nodeId: add the Table block first");
      const header = Array.isArray(a.header) ? (a.header as unknown[]).map(String) : null;
      snapshot(p.id);
      const next = writeProject(p.id, (x) => {
        x.ast = editNode(x.ast, table.id, (tb) => ({ ...tb, children: buildTableChildren(tb, rows, header, () => uid("n")) }));
      });
      return done(next, { rows: rows.length, header: header ? true : false });
    }
    case "set_gradient": {
      const id = s("nodeId");
      if (!id) return fail(400, "nodeId is required");
      if (!findNode(p.ast, id)) return fail(404, "nodeId not found");
      const colors = Array.isArray(a.colors) ? (a.colors as unknown[]).map(String).filter((c) => /^#[0-9a-fA-F]{6}$/.test(c)) : [];
      if (colors.length < 2 || colors.length > 5) return fail(400, "colors must be 2 to 5 hex colors like #2563eb");
      const kind = a.kind === "radial" ? "radial" : "linear";
      const angle = typeof a.direction === "number" ? Math.max(0, Math.min(360, a.direction)) : 135;
      snapshot(p.id);
      const next = writeProject(p.id, (x) => {
        x.ast = editNode(x.ast, id, (n) => ({ ...n, style: { ...n.style, background: gradientCss(colors, kind, angle) } }));
      });
      return done(next, { applied: gradientCss(colors, kind, angle) });
    }
    case "set_color": {
      const id = s("nodeId");
      if (!id) return fail(400, "nodeId is required");
      if (!findNode(p.ast, id)) return fail(404, "nodeId not found");
      if (!/^#[0-9a-fA-F]{6}$/.test(s("color"))) return fail(400, "color must be a hex like #2563eb");
      const target = s("target") || "text";
      const key = target === "background" ? "background" : target === "border" ? "borderColor" : target === "text" ? "color" : null;
      if (!key) return fail(400, "target must be text, background or border");
      const shade = typeof a.shade === "number" ? Math.max(-3, Math.min(3, a.shade)) : 0;
      const final = shadeHex(s("color").toLowerCase(), shade * 0.14);
      snapshot(p.id);
      const next = writeProject(p.id, (x) => {
        x.ast = editNode(x.ast, id, (n) => ({ ...n, style: { ...n.style, [key]: final } }));
      });
      return done(next, { applied: final });
    }
    case "set_effect": {
      const id = s("nodeId");
      if (!id) return fail(400, "nodeId is required");
      if (!findNode(p.ast, id)) return fail(404, "nodeId not found");
      const effect = s("effect");
      const palName = typeof p.ast.props.kitPalette === "string" && PALETTES[p.ast.props.kitPalette] ? p.ast.props.kitPalette : p.ast.props.kitMode === "light" ? "paper" : "midnight";
      const pal = PALETTES[palName];
      const accent = /^#[0-9a-fA-F]{6}$/.test(s("accent")) ? s("accent").toLowerCase() : pal.accent;
      const style: Record<string, string> =
        effect === "glow"
          ? { boxShadow: `0 0 0 1px ${hexA(accent, 0.30)}, 0 12px 44px -10px ${hexA(accent, 0.50)}` }
          : effect === "elevated"
            ? { boxShadow: "0 1px 0 rgba(255,255,255,0.05) inset, 0 26px 60px -18px rgba(0,0,0,0.65)" }
            : effect === "glass"
              ? pal.mode === "light"
                ? { background: "rgba(255,255,255,0.65)", backdropFilter: "blur(14px)", borderWidth: "1px", borderColor: "rgba(15,23,42,0.08)" }
                : { background: hexA(pal.surface, 0.55), backdropFilter: "blur(14px)", borderWidth: "1px", borderColor: "rgba(255,255,255,0.10)" }
              : effect === "flat"
                ? { boxShadow: "" }
                : null as never;
      if (!style) return fail(400, "effect must be glow, elevated, glass or flat");
      snapshot(p.id);
      const next = writeProject(p.id, (x) => {
        x.ast = editNode(x.ast, id, (n) => ({ ...n, style: { ...n.style, ...style } }));
      });
      return done(next, { applied: effect });
    }
    case "list_colors": {
      const scope = s("nodeId"); const n = scope ? findNode(p.ast, scope) : p.ast;
      if (!n) return fail(404, "nodeId not found");
      return { ok: true, data: collectColors(n, 24) };
    }
    case "set_font": {
      const f = s("font");
      if (f in FONT_SETS) {
        snapshot(p.id); return done(writeProject(p.id, (x) => { x.ast = applyFont(x.ast, f); x.ast.props = { ...x.ast.props, kitFont: f }; }));
      }
      // A library font (by id) or a full CSS stack, the same thing the Library's font list applies.
      const lib = FONTS.find((x) => x.id === f || x.label.toLowerCase() === f.toLowerCase());
      const stack = lib?.stack ?? (/,/.test(f) ? f : "");
      if (!stack) return fail(400, `font must be a set (${Object.keys(FONT_SETS).join(", ")}), a library font id from list_fonts, or a CSS font stack`);
      snapshot(p.id);
      return done(writeProject(p.id, (x) => {
        const go2 = (n: ForgeNode): ForgeNode => ({ ...n, style: n.type === "Page" || n.type === "Heading" || n.style.fontFamily ? { ...n.style, fontFamily: stack } : n.style, children: n.children.map(go2) });
        x.ast = go2(x.ast);
        x.ast.props = { ...x.ast.props, kitFont: lib?.id ?? stack };
      }), { font: stack });
    }
    case "set_radius": {
      const r = s("radius"); if (!["sharp", "soft", "round"].includes(r)) return fail(400, "radius must be sharp, soft or round");
      const cur = x0(p.ast.props.kitRadius); const ratio = ({ sharp: 0.2, soft: 1, round: 1.7 } as Record<string, number>)[r] / (({ sharp: 0.2, soft: 1, round: 1.7 } as Record<string, number>)[cur] ?? 1);
      snapshot(p.id); return done(writeProject(p.id, (x) => { const fix = (n: ForgeNode): ForgeNode => ({ ...n, style: n.style.borderRadius ? { ...n.style, borderRadius: n.style.borderRadius.replace(/(\d+(?:\.\d+)?)px/g, (m, v) => (Number(v) >= 999 ? m : `${Math.min(40, Math.round(Number(v) * ratio))}px`)) } : n.style, children: n.children.map(fix) }); x.ast = fix(x.ast); x.ast.props = { ...x.ast.props, kitRadius: r }; void applyRadius; }));
    }
    case "style_all": {
      const st = a.style && typeof a.style === "object" ? (a.style as Record<string, unknown>) : null;
      if (!st || !Object.keys(st).length) return fail(400, "style is required, e.g. {\"letterSpacing\":\"-0.02em\"}");
      const type = s("type"), nm = s("nameContains").toLowerCase();
      if (!type && !nm) return fail(400, "give type (e.g. Heading) and/or nameContains");
      const clean: Record<string, string> = {}; for (const [k, v] of Object.entries(st)) if ((typeof v === "string" || typeof v === "number") && /^[A-Za-z][A-Za-z0-9_-]{0,40}$/.test(k)) clean[k] = safeStyleValue(String(v).slice(0, 400));
      const issues = validateNode({ ...p.ast, children: [], style: { ...p.ast.style, ...clean } }); if (issues.length) return fail(422, `invalid style: ${issues[0].path} ${issues[0].problem}`);
      let count = 0; snapshot(p.id);
      const next = writeProject(p.id, (x) => { const go2 = (n: ForgeNode): ForgeNode => { const hit = n.type !== "Page" && (!type || n.type === type) && (!nm || n.name.toLowerCase().includes(nm)); if (hit) count++; return { ...n, style: hit ? { ...n.style, ...clean } : n.style, children: n.children.map(go2) }; }; x.ast = go2(x.ast); });
      return done(next, { changed: count });
    }
    case "list_piece_kinds": return { ok: true, data: pieceKinds() };
    case "list_pieces": {
      const d = await listPieces(s("kind"), s("query"), typeof a.limit === "number" ? a.limit : 60, typeof a.offset === "number" ? a.offset : 0);
      return "error" in d ? fail(404, String((d as { error?: string }).error ?? "unknown kind")) : { ok: true, data: d };
    }
    case "add_piece": {
      // The same insert the editor does when a person clicks a piece: new ids, adopted into this project's theme.
      const picked = await buildPiece({ ...a, index: a.pieceIndex ?? undefined } as Record<string, unknown>);
      if (!picked.ok) return fail(404, picked.error);
      let incoming = cloneWithNewIds(picked.tree);
      if (incoming.type === "Page") incoming = { ...incoming, type: "Section", name: `${incoming.name} section`, style: { ...incoming.style, minHeight: "100%", width: "100%", flex: "1" } };
      incoming = adoptPart(incoming, { id: p.id, name: p.name, ast: p.ast, theme: (p.theme ?? DEFAULT_THEME) as ForgeTheme } as never);
      const r = addNode(p, s("parentId") || undefined, incoming, typeof a.index === "number" ? a.index : undefined);
      return r.ok ? { ok: true, data: { ...(r.data as Record<string, unknown>), piece: picked.piece.id, name: picked.piece.name, from: picked.piece.from } } : r;
    }
    case "list_characters": {
      const q = s("query").toLowerCase();
      const any = (x: string) => !q || x.toLowerCase().includes(q);
      // A word the list has no name for ("cat") used to answer with three empty arrays and no way
      // forward. Fall back to the whole list and say so, so add_character is always reachable.
      const matched = !q || CHARS2D.some((c) => any(c.name) || any(c.group)) || PACKS.some((x) => any(x.name) || any(x.family)) || PLUSH.some((x) => any(x.name));
      const hit = matched ? any : (_x: string) => true;
      return { ok: true, data: {
        characters: CHARS2D.filter((c) => hit(c.name) || hit(c.group)).map((c) => ({ id: c.id, name: c.name, group: c.group, credit: c.credit, animated: c.animated })),
        packs: PACKS.filter((x) => hit(x.name) || hit(x.family) || hit(x.kind)).map((x) => ({ id: x.id, name: x.name, kind: x.kind, family: x.family })),
        plush: PLUSH.filter((x) => hit(x.name)).map((x) => ({ id: x.id, name: x.name })),
        how: "add_character {id} places one. ids come from this list.",
        ...(matched ? {} : { note: `nothing matched "${q}": this is the whole list` }),
      } };
    }
    case "add_character": {
      const id = s("id");
      const c = CHARS2D.find((x) => x.id === id);
      const pk = PACKS.find((x) => x.id === id);
      const pl = PLUSH.find((x) => x.id === id);
      if (!c && !pk && !pl) return fail(404, `no character "${id}": call list_characters`);
      const node = c ? charNode(c, a.animated !== false) : pk ? packNode(pk) : plushNode(pl!);
      return addNode(p, s("parentId") || undefined, node, typeof a.index === "number" ? a.index : undefined);
    }
    case "list_fonts": return { ok: true, data: { fonts: FONTS.map((f) => ({ id: f.id, label: f.label, stack: f.stack, note: f.note })), sets: Object.keys(FONT_SETS), how: "set_font {font} takes a font id from here, one of the sets, or a full CSS font stack." } };
    case "get_theme": {
      const theme = { ...DEFAULT_THEME, ...(p.theme ?? {}) } as ForgeTheme;
      return { ok: true, data: { theme, how: "set_theme {canvas, surface, surfaceAlt, border, text, muted, accent, accentText, font, radius} repaints the project to those tokens, exactly like the theme panel." } };
    }
    case "set_theme": {
      const from = { ...DEFAULT_THEME, ...(p.theme ?? {}) } as ForgeTheme;
      const to = { ...from } as ForgeTheme;
      const keys: (keyof ForgeTheme)[] = ["canvas", "surface", "surfaceAlt", "border", "text", "muted", "accent", "accentText", "font", "radius"];
      let changed = 0;
      for (const k of keys) {
        const v = typeof a[k] === "string" ? (a[k] as string).trim() : "";
        if (!v) continue;
        if (k !== "font" && k !== "radius" && !/^#[0-9a-fA-F]{6}$/.test(v)) return fail(400, `${k} must be a hex colour like #101014`);
        if (k === "radius" && !/^\d+(\.\d+)?(px|rem)$/.test(v)) return fail(400, "radius must be a length like 10px");
        (to as Record<string, string>)[k] = v;
        changed += 1;
      }
      if (!changed) return fail(400, "give at least one token: canvas, surface, surfaceAlt, border, text, muted, accent, accentText, font or radius");
      snapshot(p.id);
      const next = writeProject(p.id, (x) => {
        x.ast = retoken(x.ast, from, to);
        x.ast = { ...x.ast, style: { ...x.ast.style, fontFamily: to.font } };
        x.theme = to as unknown as Record<string, string>;
      });
      return done(next, { theme: to, changed });
    }
    case "group_nodes": {
      const ids = Array.isArray(a.nodeIds) ? (a.nodeIds as unknown[]).map(String) : s("nodeId") ? [s("nodeId")] : [];
      if (!ids.length) return fail(400, "nodeIds is required: the blocks to wrap in one container");
      const r = groupNodes(p.ast, ids, () => uid("grp"));
      if ("error" in r) return fail(422, r.error);
      snapshot(p.id);
      return done(writeProject(p.id, (x) => { x.ast = r.ast; }), { groupId: r.groupId, grouped: r.count });
    }
    case "ungroup_node": {
      const id = s("nodeId");
      if (!id) return fail(400, "nodeId is required");
      const r = ungroupNode(p.ast, id);
      if ("error" in r) return fail(422, r.error);
      snapshot(p.id);
      return done(writeProject(p.id, (x) => { x.ast = r.ast; }), { children: r.childIds });
    }
    case "undo": {
      const r = undoProject(p.id);
      return r ? { ok: true, data: { rev: r.rev, nodes: countNodes(r.ast), note: "the last edit was put back" } } : fail(409, "nothing to undo: this project has no saved earlier step");
    }
    case "redo": {
      const r = redoProject(p.id);
      return r ? { ok: true, data: { rev: r.rev, nodes: countNodes(r.ast) } } : fail(409, "nothing to redo");
    }
    default: return fail(400, `unknown op ${op}`);
  }
}
