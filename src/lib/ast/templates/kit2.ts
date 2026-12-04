import type { ForgeNode } from "../types";
import { KIT } from "./composer";
export const { n, t, wt, ic, A, chatInput, AUTO, SANS, SERIF, MONO } = KIT;

export type P = { ink: string; mute: string; line: string; bg: string; card: string; accent: string; accentFg: string; font?: string };

/** A clickable text pill. */
export function pill(label: string, go: string, bg: string, fg: string, o: { w?: string; h?: number; size?: number; line?: string; weight?: string; radius?: string; px?: string } = {}) {
  const h = o.h ?? 40;
  return A(wt(label, o.size ?? 14, fg, { height: `${h}px`, lineHeight: `${h - (o.line ? 2 : 0)}px`, paddingX: o.px ?? "20px", borderRadius: o.radius ?? "999px", background: bg, borderWidth: o.line ? "1px" : "0px", borderColor: o.line ?? "transparent", textAlign: "center", fontWeight: o.weight ?? "500", whiteSpace: "nowrap", ...(o.w ? { width: o.w } : {}) }), { go });
}
export function lnk(label: string, go: string, color: string, size = 14, extra: Record<string, string> = {}) {
  return A(wt(label, size, color, extra), { go });
}
export function screen(view: string, style: Record<string, string>, kids: ForgeNode[]) {
  return A(n("Stack", view + " screen", { flex: "1", ...style }, kids), { view });
}
export function page(name: string, bg: string, dir: "row" | "column", kids: ForgeNode[], font = SANS, first = "home") {
  return A(n("Page", name, { width: "100%", background: bg, display: "flex", flexDirection: dir, fontFamily: font }, kids), { view0: first });
}
/** Generic top navigation bar. links/right are [label, go]. */
export function topbar(o: { logo: ForgeNode; links: [string, string][]; right: ForgeNode[]; bg: string; ink: string; line?: string; h?: number; size?: number; gap?: string; px?: string; center?: boolean }) {
  return n("Row", "Top navigation", { width: "100%", height: `${o.h ?? 60}px`, flex: "none", paddingX: o.px ?? "28px", gap: o.gap ?? "28px", alignItems: "center", background: o.bg, borderBottomWidth: o.line ? "1px" : "0px", borderColor: o.line ?? "transparent" }, [
    o.logo,
    n("Row", "Links", { gap: o.gap ?? "24px", alignItems: "center", ...(o.center ? { marginLeft: "auto", marginRight: "auto" } : {}) }, o.links.map(([l, g]) => lnk(l, g, o.ink, o.size ?? 14.5))),
    n("Row", "Right", { marginLeft: o.center ? "0px" : "auto", gap: "12px", alignItems: "center" }, o.right),
  ]);
}
export function sideItem(label: string, go: string, color: string, active: boolean, activeBg: string, o: { icon?: string; size?: number; radius?: string } = {}) {
  return A(n("Row", label, { gap: "10px", alignItems: "center", paddingX: "12px", height: "34px", borderRadius: o.radius ?? "8px", background: active ? activeBg : "transparent" }, [
    ...(o.icon ? [ic(o.icon, 15, color)] : []), wt(label, o.size ?? 13.5, color, { fontWeight: active ? "600" : "400" }),
  ]), { go });
}
export function field(feed: string, ph: string, w: string, h: number, size: number, ink: string, line: string, bg = "#fff", radius = "10px") {
  return n("Row", ph, { width: w, height: `${h}px`, paddingX: "14px", borderRadius: radius, borderWidth: "1px", borderColor: line, background: bg, alignItems: "center" }, [chatInput(feed, ph, size, ink, "100%")]);
}
export function stat(label: string, value: string, sub: string, p: P) {
  return n("Stack", label, { flex: "1", padding: "18px 20px", gap: "4px", borderRadius: "12px", borderWidth: "1px", borderColor: p.line, background: p.card }, [wt(label, 12.5, p.mute), wt(value, 26, p.ink, { fontWeight: "600", letterSpacing: "-0.02em" }), wt(sub, 12, p.mute)]);
}
export function tableRows(head: string[], rows: string[][], widths: string[], p: P, size = 13) {
  const cell = (s: string, w: string, hd: boolean) => wt(s, hd ? 11.5 : size, hd ? p.mute : p.ink, { width: w, fontWeight: hd ? "500" : "400", whiteSpace: "nowrap", overflow: "hidden" });
  return n("Stack", "Table", { width: "100%", borderRadius: "12px", borderWidth: "1px", borderColor: p.line, background: p.card, overflow: "hidden" }, [
    n("Row", "Header", { paddingX: "18px", height: "38px", alignItems: "center", gap: "10px", borderBottomWidth: "1px", borderColor: p.line }, head.map((h, i) => cell(h, widths[i], true))),
    ...rows.map((r) => n("Row", r[0], { paddingX: "18px", height: "46px", alignItems: "center", gap: "10px", borderBottomWidth: "1px", borderColor: p.line }, r.map((c, i) => cell(c, widths[i], false)))),
  ]);
}
export function plansRow(plans: { name: string; price: string; per: string; blurb: string; feats: string[]; cta: string; hot?: boolean }[], p: P, go: string, radius = "16px") {
  return n("Row", "Plans", { gap: "16px", alignItems: "stretch" }, plans.map((pl) => n("Stack", pl.name, { flex: "1", padding: "26px 24px", gap: "10px", borderRadius: radius, borderWidth: pl.hot ? "2px" : "1px", borderColor: pl.hot ? p.accent : p.line, background: p.card }, [
    wt(pl.name, 19, p.ink, { fontWeight: "600" }),
    n("Row", "price", { alignItems: "flex-end", gap: "6px" }, [wt(pl.price, 38, p.ink, { fontWeight: "600", letterSpacing: "-0.02em" }), wt(pl.per, 13, p.mute, { paddingBottom: "8px" })]),
    wt(pl.blurb, 13.5, p.mute, { minHeight: "40px" }),
    pill(pl.cta, go, pl.hot ? p.accent : "transparent", pl.hot ? p.accentFg : p.ink, { h: 44, line: pl.hot ? p.accent : p.line, w: "100%" }),
    ...pl.feats.map((f) => wt("\u2713  " + f, 13.5, p.ink)),
  ])));
}
export function grad(a: string, b: string, deg = 135) { return `linear-gradient(${deg}deg, ${a}, ${b})`; }
export function tile(name: string, w: string, h: string, bg: string, radius = "12px", kids: ForgeNode[] = [], extra: Record<string, string> = {}) {
  return n("Box", name, { width: w, height: h, background: bg, borderRadius: radius, overflow: "hidden", ...extra }, kids);
}

/** Color emoji art as an image (Twemoji, CC-BY 4.0), so it renders the same everywhere. */
export function emo(ch: string, size: number, extra: Record<string, string> = {}) {
  const hex = Array.from(ch).map((c) => c.codePointAt(0)!.toString(16)).filter((x) => x !== "fe0f").join("-");
  return n("Image", "Art " + ch, { width: `${size}px`, height: `${size}px`, objectFit: "contain", background: "transparent", borderWidth: "0px", borderRadius: "0px", ...extra }, [], { src: `/emoji/${hex}.svg`, alt: "" });
}
