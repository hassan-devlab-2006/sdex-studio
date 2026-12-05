import type { ForgeNode } from "./types";
import { recolorAll } from "./ops";
import { stackHook, gridHook } from "./responsive";

/**
 * Swapping a part from one project into another.
 *
 * A swap is the default move in the editor: drag a part onto a part in another project and they
 * change places. The part has to arrive whole — children, props, responsive rules, assets,
 * interactions — and it has to arrive native to the new page. Anything that cannot come across is
 * reported before the save, not discovered afterwards.
 *
 * Everything here is pure so the editor, the REST route and the MCP tools all run the same code
 * and produce the same report.
 */

const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const norm = (m: string) => {
  const h = m.slice(0, 7);
  return (h.length === 4 ? "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h).toUpperCase();
};
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h: string) => {
  const [r, g, b] = rgb(h);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};
const sat = (h: string) => {
  const [r, g, b] = rgb(h);
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  return mx === 0 ? 0 : (mx - mn) / mx;
};
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a);
  const y = rgb(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("").toUpperCase();
};

export type Roles = { bg: string; text: string; accent: string; heading: string; body: string; radius: string; colors: string[] };

function top<T>(m: Map<T, number>): T | undefined {
  let best: T | undefined;
  let n = 0;
  for (const [k, v] of m) if (v > n) {
    best = k;
    n = v;
  }
  return best;
}
const bump = <T,>(m: Map<T, number>, k: T, w = 1) => m.set(k, (m.get(k) ?? 0) + w);

/** What a page is made of visually: background, text, accent, fonts, radius, and the colours it uses. */
export function rolesOf(root: ForgeNode): Roles {
  const bg = new Map<string, number>(), tx = new Map<string, number>(), ac = new Map<string, number>(), all = new Map<string, number>();
  const hf = new Map<string, number>(), bf = new Map<string, number>(), rad = new Map<string, number>();
  const walk = (n: ForgeNode, d: number) => {
    const w = d <= 4 ? 3 : 1;
    for (const k of ["background", "backgroundColor"]) {
      const v = n.style[k]?.match(HEX)?.[0];
      if (v) {
        const c = norm(v);
        bump(bg, c, w);
        bump(all, c, w);
        if (n.type === "Button" || sat(c) > 0.45) bump(ac, c, n.type === "Button" ? 4 : 1);
      }
    }
    if (n.style.color) {
      const v = n.style.color.match(HEX)?.[0];
      if (v) {
        bump(tx, norm(v));
        bump(all, norm(v));
      }
    }
    for (const [k, v] of Object.entries(n.style)) if (k !== "background" && k !== "backgroundColor" && k !== "color") for (const m of v.match(HEX) ?? []) bump(all, norm(m));
    if (n.style.fontFamily) bump(n.type === "Heading" ? hf : bf, n.style.fontFamily);
    if (n.style.borderRadius && /^\d+px$/.test(n.style.borderRadius)) bump(rad, n.style.borderRadius);
    n.children.forEach((c) => walk(c, d + 1));
  };
  walk(root, 0);
  const bgc = root.style.background?.match(HEX)?.[0] ? norm(root.style.background.match(HEX)![0]) : top(bg) ?? "#FFFFFF";
  const text = top(tx) ?? (lum(bgc) > 0.5 ? "#111111" : "#F5F5F5");
  const accent = top(ac) ?? [...all.keys()].sort((a, b) => sat(b) - sat(a))[0] ?? text;
  return {
    bg: bgc,
    text,
    accent,
    heading: top(hf) ?? top(bf) ?? "",
    body: top(bf) ?? top(hf) ?? "",
    radius: top(rad) ?? "",
    colors: [...all.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([c]) => c),
  };
}

/** The donor colour → target colour table the migration uses, with how many times each colour appears in the part. */
function colorPlan(part: ForgeNode, donor: Roles, target: Roles) {
  const uses = new Map<string, number>();
  const walk = (n: ForgeNode) => {
    for (const [k, v] of Object.entries(n.style)) if (k !== "transition") for (const m of v.match(HEX) ?? []) bump(uses, norm(m));
    n.children.forEach(walk);
  };
  walk(part);
  const map = new Map<string, string>();
  map.set(donor.bg, target.bg);
  map.set(donor.text, target.text);
  map.set(donor.accent, target.accent);
  const dl0 = lum(donor.bg);
  const dl1 = lum(donor.text);
  for (const c of [...uses.keys()]) {
    if (map.has(c)) continue;
    if (sat(c) > 0.45) {
      map.set(c, target.accent);
      continue;
    }
    const t = Math.abs(dl1 - dl0) < 0.05 ? 0.5 : Math.min(1, Math.max(0, (lum(c) - dl0) / (dl1 - dl0)));
    map.set(c, mix(target.bg, target.text, t));
  }
  return { map, uses };
}

const ASSET = /(?:^|["'\s(])([A-Za-z0-9_./@-]+\.(?:png|jpe?g|webp|svg|gif|avif|woff2?|ttf|otf|mp4|webm))(?=$|["'\s),])/gi;
const isExternal = (s: string) => /^(https?:|data:)/.test(s);

function collectStrings(n: ForgeNode, out: string[] = []): string[] {
  for (const v of Object.values(n.props)) if (typeof v === "string") out.push(v);
  for (const v of Object.values(n.style)) if (typeof v === "string") out.push(v);
  n.children.forEach((c) => collectStrings(c, out));
  return out;
}

function assetsOf(root: ForgeNode): string[] {
  const set = new Set<string>();
  for (const s of collectStrings(root)) {
    const m = s.match(ASSET);
    if (m) m.forEach((x) => set.add(x.trim()));
    if (/^\/(brandimg|brandlogos|mascots|characters|emoji)\//.test(s)) set.add(s);
  }
  return [...set];
}

function viewsOf(root: ForgeNode): Set<string> {
  const set = new Set<string>();
  const walk = (n: ForgeNode) => {
    const v = String(n.props.view ?? "");
    if (v) v.split("|").forEach((x) => x.trim() && set.add(x.trim()));
    n.children.forEach(walk);
  };
  walk(root);
  return set;
}

const REQUIRED: Record<string, string[]> = {
  Image: ["src"],
  Text: ["text"],
  Heading: ["text"],
  Button: ["text"],
  Video: ["src"],
  Link: [],
  Character: ["pack"],
};

export type SwapReport = {
  source: { name: string; type: string; nodes: number };
  target: { name: string; type: string; nodes: number };
  carried: { nodes: number; props: number; responsiveRules: number; assets: number; interactions: number };
  tokens: { matched: { from: string; to: string; uses: number }[]; unmatched: { from: string; to: string; uses: number }[] };
  props: { compatible: number; missingRequired: { node: string; type: string; prop: string }[] };
  dependencies: { resolved: { asset: string; where: string }[]; missing: { asset: string; where: string }[] };
  cannotCarry: { what: string; why: string }[];
  recoloredNodes: number;
  fonts: { from: string; to: string }[];
};

/** Plan a cross-project swap: what comes across, what changes, what cannot come across. */
export function planSwap(part: ForgeNode, donorRoot: ForgeNode, targetRoot: ForgeNode): { node: ForgeNode; report: SwapReport } {
  const donor = rolesOf(donorRoot);
  const target = rolesOf(targetRoot);
  const { map, uses } = colorPlan(part, donor, target);

  let nodes = 0;
  let props = 0;
  let responsive = 0;
  let interactions = 0;
  const missingRequired: { node: string; type: string; prop: string }[] = [];
  const brokenLinks = new Set<string>();
  const targetViews = viewsOf(targetRoot);

  const walk = (n: ForgeNode) => {
    nodes += 1;
    props += Object.values(n.props).filter((v) => String(v ?? "").trim()).length;
    if (Object.keys(stackHook(n)).length || Object.keys(gridHook(n)).length) responsive += 1;
    for (const k of ["go", "href", "anim", "action"]) if (n.props[k]) interactions += 1;
    const go = String(n.props.go ?? "");
    if (go && !targetViews.has(go)) brokenLinks.add(go);
    for (const req of REQUIRED[n.type] ?? []) if (!String(n.props[req] ?? "").trim()) missingRequired.push({ node: n.name, type: n.type, prop: req });
    n.children.forEach(walk);
  };
  walk(part);

  // Recolor, then re-font and re-round onto the target's look.
  let out = part;
  const pairs = [...map.entries()].filter(([f, t]) => f !== t);
  pairs.forEach(([f], i) => {
    out = recolorAll(out, f, `#00${(i + 16).toString(16).padStart(2, "0")}01`);
  });
  pairs.forEach(([, t], i) => {
    out = recolorAll(out, `#00${(i + 16).toString(16).padStart(2, "0")}01`, t);
  });
  const fonts: { from: string; to: string }[] = [];
  let recolored = 0;
  const finish = (n: ForgeNode): ForgeNode => {
    const st = { ...n.style };
    if (st.fontFamily) {
      const next = n.type === "Heading" && target.heading ? target.heading : target.body || st.fontFamily;
      if (next !== st.fontFamily) {
        if (!fonts.some((f) => f.from === st.fontFamily)) fonts.push({ from: st.fontFamily, to: next });
        st.fontFamily = next;
      }
    }
    if (target.radius && donor.radius && st.borderRadius === donor.radius) st.borderRadius = target.radius;
    const before = Object.entries(n.style).filter(([k]) => k !== "transition").map(([, v]) => (v.match(HEX) ?? []).join(",")).join("|");
    const after = Object.entries(st).filter(([k]) => k !== "transition").map(([, v]) => (v.match(HEX) ?? []).join(",")).join("|");
    if (before !== after) recolored += 1;
    return { ...n, style: st, children: n.children.map(finish) };
  };
  out = finish(out);

  // Dependencies: assets and screen links the part needs in its new home.
  const targetAssets = new Set(assetsOf(targetRoot));
  const resolved: { asset: string; where: string }[] = [];
  const missing: { asset: string; where: string }[] = [];
  for (const a of assetsOf(part)) {
    if (isExternal(a) || targetAssets.has(a)) resolved.push({ asset: a, where: isExternal(a) ? "external" : "already in this project" });
    else missing.push({ asset: a, where: "not in the target project" });
  }

  const cannotCarry: { what: string; why: string }[] = [];
  if (brokenLinks.size) cannotCarry.push({ what: `${brokenLinks.size} link${brokenLinks.size === 1 ? "" : "s"} to screens this project does not have: ${[...brokenLinks].slice(0, 4).join(", ")}`, why: "the part points at a screen that only exists in the source project; the link will do nothing until that screen is added" });
  if (missing.length) cannotCarry.push({ what: `${missing.length} asset${missing.length === 1 ? "" : "s"} missing here`, why: "the file is not part of this project, so the part will render with a broken image or fallback font" });
  if (part.props.view) cannotCarry.push({ what: "screen identity", why: "this part is a whole screen; its view name and nav entry stay with the source project unless you swap it as a screen" });
  if (missingRequired.length) cannotCarry.push({ what: `${missingRequired.length} node${missingRequired.length === 1 ? "" : "s"} missing a required prop`, why: "the node type needs that prop to render; it will show empty" });

  const report: SwapReport = {
    source: { name: part.name, type: part.type, nodes },
    target: { name: targetRoot.name, type: targetRoot.type, nodes: countNodes(targetRoot) },
    carried: { nodes, props, responsiveRules: responsive, assets: assetsOf(part).length, interactions },
    tokens: {
      matched: [...map.entries()].filter(([, t]) => target.colors.includes(t)).map(([from, to]) => ({ from, to, uses: uses.get(from) ?? 0 })).slice(0, 12),
      unmatched: [...map.entries()].filter(([, t]) => !target.colors.includes(t)).map(([from, to]) => ({ from, to, uses: uses.get(from) ?? 0 })).slice(0, 12),
    },
    props: { compatible: props - missingRequired.length, missingRequired },
    dependencies: { resolved, missing },
    cannotCarry,
    recoloredNodes: recolored,
    fonts,
  };
  return { node: out, report };
}

export function countNodes(n: ForgeNode): number {
  return 1 + n.children.reduce((s, c) => s + countNodes(c), 0);
}

/** Put a planned part into the target tree, in the slot the target node occupied. */
export function swapInTree(root: ForgeNode, targetId: string, part: ForgeNode): ForgeNode {
  if (root.id === targetId) return { ...part, id: root.id };
  return { ...root, children: root.children.map((c) => swapInTree(c, targetId, part)) };
}

/** Fold several plans into one report, so a drag that carries many blocks reports once. */
export function combineReports(reports: SwapReport[]): SwapReport {
  const sum = (pick: (r: SwapReport) => number) => reports.reduce((n, r) => n + pick(r), 0);
  const dedupe = <T,>(items: T[], key: (item: T) => string) => {
    const seen = new Set<string>();
    return items.filter((item) => (seen.has(key(item)) ? false : (seen.add(key(item)), true)));
  };
  return {
    source: reports[0]?.source ?? { name: "", type: "", nodes: 0 },
    target: reports[0]?.target ?? { name: "", type: "", nodes: 0 },
    carried: {
      nodes: sum((r) => r.carried.nodes),
      props: sum((r) => r.carried.props),
      responsiveRules: sum((r) => r.carried.responsiveRules),
      assets: sum((r) => r.carried.assets),
      interactions: sum((r) => r.carried.interactions),
    },
    tokens: {
      matched: dedupe(reports.flatMap((r) => r.tokens.matched), (t) => `${t.from}-${t.to}`),
      unmatched: dedupe(reports.flatMap((r) => r.tokens.unmatched), (t) => `${t.from}-${t.to}`),
    },
    props: {
      compatible: sum((r) => r.props.compatible),
      missingRequired: dedupe(reports.flatMap((r) => r.props.missingRequired), (p) => `${p.node}-${p.prop}`),
    },
    dependencies: {
      resolved: dedupe(reports.flatMap((r) => r.dependencies.resolved), (d) => d.asset),
      missing: dedupe(reports.flatMap((r) => r.dependencies.missing), (d) => d.asset),
    },
    cannotCarry: dedupe(reports.flatMap((r) => r.cannotCarry), (c) => c.what),
    recoloredNodes: sum((r) => r.recoloredNodes),
    fonts: dedupe(reports.flatMap((r) => r.fonts), (f) => `${f.from}-${f.to}`),
  };
}

/** One line for a chat or a toast: the shape of the report in words. */
export function reportLine(r: SwapReport): string {
  return carriedLine([r]);
}

/** One line for a set of plans, so a drag that carries several blocks reports once, not once each. */
export function carriedLine(reports: SwapReport[]): string {
  if (!reports.length) return "";
  const total = reports.reduce(
    (acc, r) => ({
      nodes: acc.nodes + r.carried.nodes,
      props: acc.props + r.carried.props,
      responsiveRules: acc.responsiveRules + r.carried.responsiveRules,
      assets: acc.assets + r.carried.assets,
      interactions: acc.interactions + r.carried.interactions,
      dropped: acc.dropped + r.cannotCarry.length,
    }),
    { nodes: 0, props: 0, responsiveRules: 0, assets: 0, interactions: 0, dropped: 0 },
  );
  const many = (count: number, one: string, more = `${one}s`) => `${count} ${count === 1 ? one : more}`;
  const bits = [many(total.nodes, "node"), many(total.props, "prop"), many(total.responsiveRules, "responsive rule"), many(total.assets, "asset"), many(total.interactions, "interaction")];
  const tail = total.dropped ? ` ${total.dropped} thing${total.dropped === 1 ? "" : "s"} cannot come across.` : " Nothing dropped.";
  return `Carried ${bits.join(", ")}.${tail}`;
}
