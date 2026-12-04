import type { ForgeNode } from "@/lib/ast/types";
import { recolorAll } from "@/lib/ast/ops";

const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const norm = (m: string) => { const h = m.slice(0, 7); return (h.length === 4 ? "#" + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h).toUpperCase(); };
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h: string) => { const [r, g, b] = rgb(h); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
const sat = (h: string) => { const [r, g, b] = rgb(h); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; };
const mix = (a: string, b: string, t: number) => { const x = rgb(a), y = rgb(b); return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("").toUpperCase(); };

type Roles = { bg: string; text: string; accent: string; heading: string; body: string; radius: string; colors: string[] };
function top<T>(m: Map<T, number>): T | undefined { let b: T | undefined, n = 0; for (const [k, v] of m) if (v > n) { b = k; n = v; } return b; }
const bump = <T,>(m: Map<T, number>, k: T, w = 1) => m.set(k, (m.get(k) ?? 0) + w);

/** What a page is made of, visually: its background, text color, accent, fonts and corner radius. */
export function roles(root: ForgeNode): Roles {
  const bg = new Map<string, number>(), tx = new Map<string, number>(), ac = new Map<string, number>(), all = new Map<string, number>();
  const hf = new Map<string, number>(), bf = new Map<string, number>(), rad = new Map<string, number>();
  const walk = (n: ForgeNode, d: number) => {
    const w = d <= 4 ? 3 : 1;
    for (const k of ["background", "backgroundColor"]) { const v = n.style[k]?.match(HEX)?.[0]; if (v) { const c = norm(v); bump(bg, c, w); bump(all, c, w); if (n.type === "Button" || sat(c) > 0.45) bump(ac, c, n.type === "Button" ? 4 : 1); } }
    if (n.style.color) { const v = n.style.color.match(HEX)?.[0]; if (v) { bump(tx, norm(v)); bump(all, norm(v)); } }
    for (const [k, v] of Object.entries(n.style)) if (k !== "background" && k !== "backgroundColor" && k !== "color") for (const m of v.match(HEX) ?? []) bump(all, norm(m));
    if (n.style.fontFamily) bump(n.type === "Heading" ? hf : bf, n.style.fontFamily);
    if (n.style.borderRadius && /^\d+px$/.test(n.style.borderRadius)) bump(rad, n.style.borderRadius);
    n.children.forEach((c) => walk(c, d + 1));
  };
  walk(root, 0);
  const bgc = root.style.background?.match(HEX)?.[0] ? norm(root.style.background.match(HEX)![0]) : top(bg) ?? "#FFFFFF";
  const text = top(tx) ?? (lum(bgc) > 0.5 ? "#111111" : "#F5F5F5");
  const accent = top(ac) ?? [...all.keys()].sort((a, b) => sat(b) - sat(a))[0] ?? text;
  return { bg: bgc, text, accent, heading: top(hf) ?? top(bf) ?? "", body: top(bf) ?? top(hf) ?? "", radius: top(rad) ?? "", colors: [...all.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14).map(([c]) => c) };
}

/** Make a part taken from another page look native on this one: colors by role, fonts, corner radius. */
export function restyleToBase(part: ForgeNode, donorRoot: ForgeNode, baseRoot: ForgeNode): ForgeNode {
  return mapRoles(part, roles(donorRoot), roles(baseRoot));
}
/** Repaint a whole tree to a target look: bg, text and accent hex colors, optional heading/body font and radius. */
export function rethemeTo(root: ForgeNode, t: { bg: string; text: string; accent: string; font?: string; radius?: string }): ForgeNode {
  const d = roles(root);
  return mapRoles(root, d, { bg: norm(t.bg), text: norm(t.text), accent: norm(t.accent), heading: t.font ?? "", body: t.font ?? "", radius: t.radius ?? "", colors: [] });
}
function mapRoles(part: ForgeNode, d: Roles, b: Roles): ForgeNode {
  const map = new Map<string, string>();
  map.set(d.bg, b.bg); map.set(d.text, b.text); map.set(d.accent, b.accent);
  const dl0 = lum(d.bg), dl1 = lum(d.text);
  for (const c of d.colors) {
    if (map.has(c)) continue;
    if (sat(c) > 0.45) { map.set(c, b.accent); continue; }
    const t = Math.abs(dl1 - dl0) < 0.05 ? 0.5 : Math.min(1, Math.max(0, (lum(c) - dl0) / (dl1 - dl0)));
    map.set(c, mix(b.bg, b.text, t));
  }
  let out = part;
  const ph = [...map.entries()].filter(([f, t]) => f !== t);
  ph.forEach(([f], i) => { out = recolorAll(out, f, `#00${(i + 16).toString(16).padStart(2, "0")}01`); });
  ph.forEach(([, t], i) => { out = recolorAll(out, `#00${(i + 16).toString(16).padStart(2, "0")}01`, t); });
  const fix = (n: ForgeNode): ForgeNode => {
    const st = { ...n.style };
    if (st.fontFamily) st.fontFamily = n.type === "Heading" && b.heading ? b.heading : b.body || st.fontFamily;
    if (b.radius && d.radius && st.borderRadius === d.radius) st.borderRadius = b.radius;
    return { ...n, style: st, children: n.children.map(fix) };
  };
  return fix(out);
}
