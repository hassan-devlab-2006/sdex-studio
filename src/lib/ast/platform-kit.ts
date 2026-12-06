import type { ForgeNode, Styles } from "./types";
import { ELEMENTS } from "./registry";
import { KIT } from "./library";

export type PlatformParams = {
  name: string;
  tagline?: string;
  description?: string;
  accent?: string;
  mode?: "dark" | "light";
  logos?: string[];
  features?: { title: string; body: string; icon?: string }[];
  stats?: { value: string; label: string }[];
  plans?: { name: string; price: string; per?: string; features: string[]; popular?: boolean }[];
  testimonials?: { name: string; role: string; quote: string }[];
  projects?: string[];
  /** Hero layout: centered, or copy beside a product window. */
  hero?: "center" | "split";
  /** Type pairing. */
  font?: "sans" | "grotesk" | "serif" | "mono" | "rounded";
  /** Corner style for cards, buttons and fields. */
  radius?: "sharp" | "soft" | "round";
  /** Home section order and selection, any of: hero, logos, features, spotlight, stats, testimonials, pricing, faq, cta. */
  layout?: string[];
  /** Ready-made look bundle that sets hero, font, radius, density, mode and section variants. Any explicit option still wins. */
  look?: "editorial" | "studio" | "terminal" | "friendly" | "bold";
  /** Feature section layout. */
  features_layout?: "cards" | "rows" | "bento";
  /** Testimonial layout. */
  quotes_layout?: "grid" | "feature";
  /** Hero background and alignment. */
  hero_style?: "glow" | "plain" | "left";
  /** Section spacing. */
  density?: "compact" | "normal" | "airy";
  /** Palette name. Dark: midnight, graphite, forest, plum, ember, ocean. Light: paper, cream, mint, blush, slate, mono. Implies mode; omit to vary by product name. */
  palette?: string;
  /** Copy tone for the marketing text. Omit to vary by product name. */
  tone?: ToneKey;
  /** Show the framed product window in the hero, or drop it for a type-only hero. */
  hero_visual?: "window" | "none";
  /** Industry bundle: restaurant, store and devtool get their own screens, sections and copy (no SaaS filler). Omit or "auto" to infer from name + description; "saas" forces the app platform. */
  industry?: "auto" | "saas" | "restaurant" | "store" | "devtool";
  /** Real image URLs for the hero, gallery, dishes and products. */
  images?: string[];
  /** Menu dishes (restaurant) or products (store): title, body, price. */
  items?: { title: string; body: string; price?: string }[];
};

export type ToneKey = "plain" | "playful" | "formal" | "bold" | "editorial" | "technical";

type Look = { hero: "center" | "split"; font: string; radius: "sharp" | "soft" | "round"; density: "compact" | "normal" | "airy"; mode: "dark" | "light"; features: "cards" | "rows" | "bento"; quotes: "grid" | "feature"; heroStyle: "glow" | "plain" | "left"; layout?: string[]; palette: string; tone: ToneKey; heroVisual: "window" | "none" };
const LOOKS: Record<string, Look> = {
  editorial: { hero: "center", font: "playfair", radius: "sharp", density: "airy", mode: "light", features: "rows", quotes: "feature", heroStyle: "plain", layout: ["hero", "statement", "features", "testimonials", "stats", "pricing", "faq", "cta"], palette: "cream", tone: "editorial", heroVisual: "none" },
  studio: { hero: "split", font: "grotesk", radius: "round", density: "normal", mode: "dark", features: "bento", quotes: "grid", heroStyle: "glow", palette: "plum", tone: "plain", heroVisual: "window" },
  terminal: { hero: "split", font: "mono", radius: "sharp", density: "compact", mode: "dark", features: "rows", quotes: "grid", heroStyle: "plain", layout: ["hero", "stats", "steps", "features", "pricing", "faq", "newsletter"], palette: "forest", tone: "technical", heroVisual: "window" },
  friendly: { hero: "center", font: "rounded", radius: "round", density: "airy", mode: "light", features: "bento", quotes: "feature", heroStyle: "glow", layout: ["hero", "logos", "features", "steps", "testimonials", "pricing", "newsletter", "cta"], palette: "mint", tone: "playful", heroVisual: "window" },
  bold: { hero: "split", font: "sora", radius: "soft", density: "normal", mode: "dark", features: "cards", quotes: "feature", heroStyle: "left", layout: ["hero", "logos", "spotlight", "stats", "testimonials", "pricing", "cta"], palette: "ember", tone: "bold", heroVisual: "window" },
};

export const FONT_SETS: Record<string, { body: string; head: string }> = {
  sans: { body: "Inter, system-ui, sans-serif", head: "Inter, system-ui, sans-serif" },
  grotesk: { body: "Inter, system-ui, sans-serif", head: "'Space Grotesk', Inter, system-ui, sans-serif" },
  serif: { body: "Inter, system-ui, sans-serif", head: "Fraunces, Georgia, serif" },
  mono: { body: "'JetBrains Mono', ui-monospace, monospace", head: "'JetBrains Mono', ui-monospace, monospace" },
  rounded: { body: "Nunito, system-ui, sans-serif", head: "Nunito, system-ui, sans-serif" },
  playfair: { body: "Inter, system-ui, sans-serif", head: "'Playfair Display', Georgia, serif" },
  sora: { body: "Sora, system-ui, sans-serif", head: "Sora, system-ui, sans-serif" },
  outfit: { body: "Outfit, system-ui, sans-serif", head: "Outfit, system-ui, sans-serif" },
  manrope: { body: "Manrope, system-ui, sans-serif", head: "Manrope, system-ui, sans-serif" },
};
const RADIUS_K: Record<string, number> = { sharp: 0.2, soft: 1, round: 1.7 };
const SECTION_IDS = ["hero", "logos", "features", "spotlight", "stats", "steps", "statement", "testimonials", "pricing", "faq", "newsletter", "cta"];
const ORDERS = [
  ["hero", "logos", "features", "stats", "testimonials", "pricing", "faq", "cta"],
  ["hero", "statement", "features", "steps", "testimonials", "pricing", "cta"],
  ["hero", "stats", "steps", "features", "pricing", "faq", "newsletter"],
  ["hero", "features", "statement", "stats", "pricing", "testimonials", "cta"],
  ["hero", "spotlight", "steps", "stats", "testimonials", "pricing", "faq", "cta"],
];
const hashOf = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/** Corner scale for every rounded box (pills and circles stay round). */
export function applyRadius(root: ForgeNode, scale: "sharp" | "soft" | "round"): ForgeNode {
  const k = RADIUS_K[scale] ?? 1;
  const fix = (v: string) => v.replace(/(\d+(?:\.\d+)?)px/g, (_m, n) => { const x = Number(n); return x >= 999 ? _m : `${Math.min(40, Math.round(x * k))}px`; });
  const go2 = (n: ForgeNode): ForgeNode => ({ ...n, style: n.style.borderRadius ? { ...n.style, borderRadius: fix(n.style.borderRadius) } : n.style, children: n.children.map(go2) });
  return go2(root);
}
/** Type pairing: body font on the page, display font on headings. */
export function applyFont(root: ForgeNode, font: string): ForgeNode {
  const f = FONT_SETS[font] ?? FONT_SETS.sans;
  const go2 = (n: ForgeNode): ForgeNode => {
    let style = n.style;
    if (n.type === "Page") style = { ...style, fontFamily: f.body };
    else if (n.type === "Heading") style = { ...style, fontFamily: f.head };
    else if (style.fontFamily) style = { ...style, fontFamily: f.body };
    return { ...n, style, children: n.children.map(go2) };
  };
  return go2(root);
}
function featuresRows(): ForgeNode {
  const row = (i: string, a: string, b: string) => mk("Row", "Feature " + a, { gap: "18px", alignItems: "flex-start", paddingY: "18px", borderTopWidth: "1px", borderColor: "#26262e", borderStyle: "solid", width: "100%" }, [tile(i), mk("Stack", "Feature copy", { gap: "6px", flex: "1" }, [h(a, { fontSize: "19px", fontWeight: "700" }, "Feature title"), lbl(b, { fontSize: "15px" }, "Feature text")])]);
  return mk("Section", "Features", { ...KIT.SEC } as Styles, [mk("Row", "Features layout", { ...WRAP, gap: "64px", alignItems: "flex-start" }, [
    mk("Stack", "Features intro", { flex: "1", gap: "16px", alignItems: "flex-start" }, [eyebrow("Why teams switch"), ttl("Everything you need, nothing you don't", "40px", { maxWidth: "460px" }), lbl("Three reasons teams pick us.", {}, "Intro")]),
    mk("Stack", "Feature list", { flex: "1.2", gap: "0px" }, [row("chart", "Fast", "Loads in a blink on any device, even on a slow connection."), row("lock", "Secure", "Your data stays yours, with access you control per person."), row("layers", "Flexible", "Fits the way your team already works, from day one.")]),
  ])]);
}
function featuresBento(): ForgeNode {
  const big = (i: string, a: string, b: string) => surf("Feature " + a, { flex: "1.3", gap: "14px", padding: "32px", justifyContent: "space-between", minHeight: "320px" }, [tile(i), mk("Stack", "Feature copy", { gap: "10px" }, [h(a, { fontSize: "30px", fontWeight: "800", letterSpacing: "-0.02em" }, "Feature title"), lbl(b, { fontSize: "16px" }, "Feature text")])]);
  const small = (i: string, a: string, b: string) => surf("Feature " + a, { gap: "10px", flex: "1" }, [tile(i), h(a, { fontSize: "19px", fontWeight: "700", marginTop: "6px" }, "Feature title"), lbl(b, { fontSize: "15px" }, "Feature text")]);
  return mk("Section", "Features", { ...KIT.SEC } as Styles, [
    eyebrow("Why teams switch"), ttl("Everything you need, nothing you don't", "40px", { textAlign: "center", maxWidth: "720px" }), lbl("Three reasons teams pick us.", { textAlign: "center" }, "Intro"),
    mk("Row", "Feature bento", { ...WRAP, gap: "20px", marginTop: "12px", alignItems: "stretch" }, [big("chart", "Fast", "Loads in a blink on any device, even on a slow connection."), mk("Stack", "Feature stack", { flex: "1", gap: "20px" }, [small("lock", "Secure", "Your data stays yours, with access you control per person."), small("layers", "Flexible", "Fits the way your team already works, from day one.")])]),
  ]);
}
function quotesFeature(): ForgeNode {
  const q = KIT.testimonials();
  const grid = q.children.find((c) => c.name === "Quotes");
  const cards = grid?.children ?? [];
  const first = cards[0];
  if (!grid || !first) return q;
  walk(first, (n) => { if (n.name === "Quote") n.style = { ...n.style, fontSize: "28px", lineHeight: "1.35", letterSpacing: "-0.01em" }; });
  first.style = { ...first.style, padding: "40px", gap: "24px" };
  const rest = cards.slice(1);
  const wrap = mk("Stack", "Quotes", { ...WRAP, gap: "20px", marginTop: "12px" }, [first, mk("Grid", "More quotes", { gridColumns: "2", gap: "20px", width: "100%" }, rest)]);
  return { ...q, children: q.children.map((c) => (c === grid ? wrap : c)) };
}
export function applyDensity(root: ForgeNode, d: "compact" | "normal" | "airy"): ForgeNode {
  const k = d === "compact" ? 0.65 : d === "airy" ? 1.35 : 1;
  if (k === 1) return root;
  const go2 = (n: ForgeNode): ForgeNode => {
    let style = n.style;
    if (n.type === "Section" && style.padding) style = { ...style, padding: style.padding.replace(/(\d+)px/, (_m, v) => `${Math.round(Number(v) * k)}px`) .replace(/(\d+)px(\s+\d+px)$/, (_m, v, r) => `${Math.round(Number(v) * k)}px${r}`) };
    return { ...n, style, children: n.children.map(go2) };
  };
  return go2(root);
}
function heroLook(hero: ForgeNode, st: "glow" | "plain" | "left") {
  if (st === "plain") hero.style = { ...hero.style, background: "#0a0a0d" };
  if (st === "left") walk(hero, (n) => { if (n.style.textAlign === "center") n.style = { ...n.style, textAlign: "left" }; if (n.type === "Stack" || n.name === "Hero") n.style = { ...n.style, alignItems: "flex-start" }; if (n.name === "Buttons") n.style = { ...n.style, justifyContent: "flex-start" }; });
}

/** Re-tint a freshly built block with the project's own palette, type and corners. */
export function tintBlock(block: ForgeNode, page: ForgeNode): ForgeNode {
  const pal = page.props.kitPalette && PALETTES[page.props.kitPalette] ? page.props.kitPalette : page.props.kitMode === "light" ? "paper" : "midnight";
  const mode = PALETTES[pal].mode;
  const accent = page.props.kitAccent;
  if (!accent || !HEX.test(accent)) return block;
  let b = recolor(block, palette(pal, accent), mode, accent);
  if (page.props.kitFont) b = applyFont(b, page.props.kitFont);
  if (page.props.kitRadius) b = applyRadius(b, page.props.kitRadius as "soft");
  return b;
}

const { mk, t, h, surf, tile, eyebrow, btnP, btnS, ttl, lbl, WRAP, SH, SEC } = KIT;
const HEX = /^#[0-9a-fA-F]{6}$/;

type Pal = { mode: "dark" | "light"; accent: string; bg: string; surface: string; alt: string; border: string; text: string; soft: string; muted: string };
export const PALETTES: Record<string, Pal> = {
  midnight: { mode: "dark", accent: "#7c9cff", bg: "#0a0a0d", surface: "#16161d", alt: "#21212b", border: "#2f2f3b", text: "#f2f2f4", soft: "#c9c9d2", muted: "#8a8a93" },
  graphite: { mode: "dark", accent: "#e8e8e8", bg: "#0c0c0c", surface: "#1a1a1a", alt: "#262626", border: "#383838", text: "#f5f5f5", soft: "#cfcfcf", muted: "#8c8c8c" },
  forest: { mode: "dark", accent: "#4ade80", bg: "#08120e", surface: "#13231b", alt: "#1c3028", border: "#2c4a3b", text: "#eaf5ee", soft: "#c3dccb", muted: "#86a395" },
  plum: { mode: "dark", accent: "#d28bff", bg: "#120a1a", surface: "#221531", alt: "#2f1e46", border: "#432b60", text: "#f5eefc", soft: "#dcc9ee", muted: "#a18ab8" },
  ember: { mode: "dark", accent: "#ff8a4c", bg: "#140c08", surface: "#271a10", alt: "#342317", border: "#4c3624", text: "#faf0e8", soft: "#e6cdb9", muted: "#b39a88" },
  ocean: { mode: "dark", accent: "#38bdf8", bg: "#07121c", surface: "#122435", alt: "#1a3349", border: "#284a66", text: "#e8f3fb", soft: "#bcd6ea", muted: "#7f9db5" },
  paper: { mode: "light", accent: "#4f46e5", bg: "#eef1f8", surface: "#ffffff", alt: "#e6e9f3", border: "#d2d8e6", text: "#0f1220", soft: "#2b3148", muted: "#576078" },
  cream: { mode: "light", accent: "#c2410c", bg: "#f6efdf", surface: "#fffdf8", alt: "#efe6d2", border: "#d9cbae", text: "#1e1a14", soft: "#3b3329", muted: "#6b6256" },
  mint: { mode: "light", accent: "#0f9d75", bg: "#e8f3ed", surface: "#ffffff", alt: "#dcebe2", border: "#bcd8c8", text: "#0d2118", soft: "#25443a", muted: "#4c6b5c" },
  blush: { mode: "light", accent: "#d6336c", bg: "#faecec", surface: "#ffffff", alt: "#f6dddd", border: "#e6bcbc", text: "#2a1215", soft: "#4a2a2e", muted: "#7a5558" },
  slate: { mode: "light", accent: "#2563eb", bg: "#e6ebf3", surface: "#ffffff", alt: "#dae1ec", border: "#bfcbde", text: "#0f1a2a", soft: "#26364d", muted: "#51607a" },
  mono: { mode: "light", accent: "#111111", bg: "#ffffff", surface: "#fafafa", alt: "#f0f0f0", border: "#dcdcdc", text: "#0a0a0a", soft: "#2a2a2a", muted: "#666666" },
};
const PAL_ORDER = Object.keys(PALETTES);

/** Token map: the default (midnight) token hex -> this palette's value. Exact matches only, so accent and text stay distinct. */
function palette(name: string, accent: string): Record<string, string> {
  const P = PALETTES[name] ?? PALETTES.midnight;
  const n = parseInt(accent.slice(1), 16);
  const lin = [n >> 16, (n >> 8) & 255, n & 255].map((c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
  const lum = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  const onAccent = lum > 0.35 ? "#0a0a0c" : "#ffffff";
  return {
    "#0a0a0d": P.bg, "#0b0b0e": P.bg, "#101014": P.surface, "#0e0e12": P.surface, "#111116": P.surface,
    "#1b1b21": P.alt, "#1f1f26": P.alt, "#1d1d22": P.alt, "#1d1d24": P.alt,
    "#26262e": P.border, "#191920": P.border, "#232329": P.border, "#24242c": P.border, "#2a2a33": P.border, "#2b2b34": P.border,
    "#f2f2f4": P.text, "#e4e4ea": P.text, "#dedee5": P.text, "#ededf1": P.text,
    "#d5d5dc": P.soft, "#c9c9d2": P.soft, "#c3c3cc": P.soft, "#cfcfd8": P.soft, "#b6b6c0": P.soft, "#b9b9c3": P.soft,
    "#a8a8b2": P.muted, "#a9a9b4": P.muted, "#8a8a93": P.muted, "#8a8a95": P.muted, "#8d8d98": P.muted, "#7d7d88": P.muted, "#7b7b86": P.muted, "#6d6d78": P.muted, "#5e5e69": P.muted,
    "#f3f3f5": accent, "#d9d9e1": accent, "#0a0a0c": onAccent,
    // The preset library's own accent (library.ts ACCENT) and its on-accent ink. Without these two the
    // donor's purple survived every palette and the accent somebody asked for never reached the page.
    "#5b5bd6": accent, "#fffffe": onAccent,
    // Accent tints for icon chips, active nav pills and delta pills (sentinel source hexes, unused elsewhere).
    "#2f2f45": mixHex(P.bg, accent, 0.14), "#47476a": mixHex(P.bg, accent, 0.30),
  };
}

function recolor(node: ForgeNode, map: Record<string, string>, mode: "dark" | "light", accent: string): ForgeNode {
  const glow0 = map["#1b1b21"] ?? "#1b1b21";
  const style: Record<string, string> = {};
  for (const [k, v] of Object.entries(node.style)) {
    let out = v.replace(/#[0-9a-fA-F]{6}\b/g, (m) => map[m.toLowerCase()] ?? m);
    if (k === "boxShadow" && mode === "light") out = out.replace(/rgba\(0,0,0,([0-9.]+)\)/g, (_m, a) => `rgba(24,32,70,${Number(a) > 0.4 ? 0.16 : 0.08})`);
    if (k === "boxShadow" && mode === "dark" && /^0 [0-9]+px [0-9]+px rgba\(0,0,0,0\.3[0-9]*\)$/.test(out)) out = out.replace(/\)$/, ")");
    style[k] = out;
  }
  // The accent also tints the hero glow so a coloured brand reads as one product.
  if (style.background && /radial-gradient/.test(style.background) && mode === "dark") style.background = style.background.replace(new RegExp(glow0, "gi"), mixHex(glow0, accent, 0.24));
  void accent;
  return { ...node, style, children: node.children.map((c) => recolor(c, map, mode, accent)) };
}
function mixHex(a: string, b: string, k: number): string {
  const p = (x: string) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const [pa, pb] = [p(a), p(b)];
  return "#" + pa.map((c, i) => Math.round(c * (1 - k) + pb[i] * k).toString(16).padStart(2, "0")).join("");
}

function walk(node: ForgeNode, fn: (n: ForgeNode) => void) { fn(node); node.children.forEach((c) => walk(c, fn)); }
const view = (n: ForgeNode, v: string) => { n.props = { ...n.props, view: v }; return n; };
const go = (n: ForgeNode, to: string) => { n.props = { ...n.props, go: to }; return n; };
function setText(root: ForgeNode, map: Map<string, string>) { walk(root, (n) => { if (n.props.text !== undefined && map.has(n.props.text)) n.props = { ...n.props, text: map.get(n.props.text)! }; }); }
function find(root: ForgeNode, name: string): ForgeNode | undefined { let r: ForgeNode | undefined; walk(root, (n) => { if (!r && n.name === name) r = n; }); return r; }

const NAV: [string, string, string][] = [["Dashboard", "chart", "dashboard"], ["Projects", "layers", "projects"], ["Settings", "settings", "settings"]];

function appShell(name: string, active: string, userInitials: string, body: ForgeNode[]): ForgeNode {
  const item = ([label, icon, to]: [string, string, string]) => go(mk("Row", "Nav " + label, { gap: "12px", alignItems: "center", padding: "10px 12px", borderRadius: "10px", background: to === active ? "#2f2f45" : "transparent" }, [
    mk("Icon", label + " icon", { width: "18px", height: "18px", color: to === active ? "#f3f3f5" : "#8a8a93" }, [], { name: icon }),
    t(label, { fontSize: "14px", fontWeight: to === active ? "700" : "500", color: to === active ? "#f2f2f4" : "#8a8a93" }, "Label " + label),
  ]), to);
  const caps = (c: string) => t(c, { fontSize: "11px", fontWeight: "700", letterSpacing: "0.08em", color: "#6d6d78", padding: "14px 12px 6px" }, "Section " + c);
  const side = mk("Stack", "Sidebar", { width: "250px", minHeight: "900px", padding: "24px 16px", gap: "6px", background: "#101014", borderColor: "#26262e", borderRightWidth: "1px" }, [
    go(mk("Row", "Brand", { gap: "10px", alignItems: "center", padding: "4px 12px 20px" }, [mk("Box", "Logo mark", { width: "28px", height: "28px", borderRadius: "8px", background: "#f3f3f5" }), t(name, { fontSize: "17px", fontWeight: "800", letterSpacing: "-0.02em", color: "#f2f2f4" }, "Brand name")]), "home"),
    caps("WORKSPACE"),
    ...NAV.map(item),
    mk("Box", "Spacer", { height: "340px" }),
    caps("ACCOUNT"),
    go(mk("Row", "User", { gap: "12px", alignItems: "center", padding: "12px", borderRadius: "12px", borderWidth: "1px", borderColor: "#26262e", background: "#0e0e12" }, [
      mk("Box", "Avatar", { width: "36px", height: "36px", borderRadius: "999px", display: "flex", alignItems: "center", justifyContent: "center", background: "#f3f3f5" }, [t(userInitials, { fontSize: "13px", fontWeight: "800", color: "#0a0a0c" }, "Initials")]),
      mk("Stack", "Who", { gap: "1px" }, [t("Your account", { fontSize: "13px", fontWeight: "700", color: "#f2f2f4" }, "User name"), t("Free plan", { fontSize: "12px", color: "#8a8a93" }, "Plan")]),
    ]), "settings"),
  ]);
  return mk("Row", "App " + active, { width: "100%", minHeight: "900px", alignItems: "stretch", gap: "0px", background: "#0a0a0d" }, [side, mk("Stack", "Main", { flex: "1", padding: "36px 40px", gap: "28px" }, body)]);
}

const pageHead = (title: string, sub: string, action?: ForgeNode) => mk("Row", "Page header", { width: "100%", alignItems: "center", justifyContent: "space-between" }, [
  mk("Stack", "Titles", { gap: "4px" }, [mk("Heading", "Page title", { fontSize: "30px", fontWeight: "800", letterSpacing: "-0.02em", color: "#f2f2f4" }, [], { text: title, level: "h1" }), lbl(sub, { fontSize: "15px" }, "Page subtitle")]),
  ...(action ? [action] : []),
]);

function dashboard(name: string, ini: string): ForgeNode {
  // Delta pill: accent for up, warm red for down - the only two semantic colors, kept distinct from every palette.
  const delta = (d: string, up: boolean) => mk("Row", "Delta", { gap: "6px", alignItems: "center", padding: "4px 10px", borderRadius: "999px", background: up ? "#2f2f45" : "rgba(248,113,113,0.12)" }, [
    t(up ? "▲" : "▼", { fontSize: "9px", color: up ? "#f3f3f5" : "#f87171" }, "Arrow"),
    t(d, { fontSize: "12px", fontWeight: "700", color: up ? "#f3f3f5" : "#f87171" }, "Delta"),
  ]);
  const kpi = (l: string, v: string, d: string, icon: string, up: boolean) => surf("KPI " + l, { gap: "12px", borderRadius: "14px" }, [mk("Row", "KPI head", { justifyContent: "space-between", alignItems: "center", width: "100%" }, [t(l, { fontSize: "13px", color: "#8a8a93", fontWeight: "500" }, "KPI label"), tile(icon, 38)]), t(v, { fontSize: "32px", fontWeight: "800", letterSpacing: "-0.03em", color: "#f2f2f4" }, "KPI value"), mk("Row", "Delta row", { gap: "8px", alignItems: "center" }, [delta(d, up), t("vs last month", { fontSize: "12px", color: "#6d6d78" }, "Delta note")])]);
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], hs = [90, 130, 110, 170, 150, 210, 180];
  const bars = hs.map((hh, i) => mk("Stack", "Day " + days[i], { flex: "1", alignItems: "center", gap: "10px", justifyContent: "flex-end" }, [mk("Box", "Bar " + days[i], { width: "100%", height: hh + "px", borderRadius: "8px 8px 3px 3px", background: i === 5 ? "#f3f3f5" : "#2f2f45" }), t(days[i], { fontSize: "12px", color: "#8a8a93" }, "Day label")]));
  const seg = (l: string, on: boolean) => mk("Row", "Seg " + l, { padding: "6px 12px", borderRadius: "8px", background: on ? "#2f2f45" : "transparent" }, [t(l, { fontSize: "12px", fontWeight: on ? "700" : "500", color: on ? "#f2f2f4" : "#8a8a93" }, "Seg label")]);
  const act = (icon: string, a: string, b: string, when: string, last: boolean) => mk("Row", "Activity", { gap: "14px", alignItems: "center", width: "100%", padding: "14px 0", borderBottomWidth: last ? "0px" : "1px", borderBottomColor: "#26262e" }, [tile(icon, 38), mk("Stack", "Text", { gap: "2px", flex: "1" }, [t(a, { fontSize: "14px", fontWeight: "600", color: "#f2f2f4" }, "Title"), t(b, { fontSize: "13px", color: "#8a8a93" }, "Detail")]), t(when, { fontSize: "12px", color: "#6d6d78" }, "When")]);
  const pill = (txt: string, ok: boolean) => mk("Row", "Status " + txt, { padding: "4px 10px", borderRadius: "999px", background: ok ? "#2f2f45" : "rgba(251,191,36,0.12)", alignItems: "center" }, [t(txt, { fontSize: "12px", fontWeight: "700", color: ok ? "#f3f3f5" : "#fbbf24" }, "Status")]);
  const th = (c: string, right = false, flex?: string) => t(c, { fontSize: "11px", fontWeight: "700", letterSpacing: "0.07em", color: "#6d6d78", flex: flex ?? (right ? "0 0 110px" : "1"), textAlign: right ? "right" : "left" }, "Col " + c);
  const txn = (cust: string, mail: string, plan: string, amt: string, ok: boolean, date: string) => mk("Row", "Txn " + cust, { width: "100%", alignItems: "center", gap: "16px", padding: "14px 0", borderTopWidth: "1px", borderTopColor: "#26262e" }, [
    mk("Stack", "Cust", { flex: "1.4", gap: "1px" }, [t(cust, { fontSize: "14px", fontWeight: "600", color: "#f2f2f4" }, "Customer"), t(mail, { fontSize: "12px", color: "#6d6d78" }, "Email")]),
    t(plan, { fontSize: "13px", color: "#c9c9d2", flex: "1" }, "Plan"),
    t(amt, { fontSize: "13px", fontWeight: "600", color: "#f2f2f4", flex: "0 0 90px", textAlign: "right" }, "Amount"),
    mk("Row", "Status cell", { flex: "0 0 90px", justifyContent: "flex-end" }, [pill(ok ? "Paid" : "Pending", ok)]),
    t(date, { fontSize: "12px", color: "#6d6d78", flex: "0 0 110px", textAlign: "right" }, "Date"),
  ]);
  return view(appShell(name, "dashboard", ini, [
    pageHead("Overview", "Here is what happened this week.", go(btnP("New report"), "projects")),
    mk("Grid", "KPIs", { width: "100%", gridColumns: "4", gap: "20px" }, [kpi("Monthly recurring revenue", "$48,920", "12.4%", "chart", true), kpi("Active customers", "3,248", "8.1%", "user", true), kpi("Net revenue retention", "118%", "3.2%", "layers", true), kpi("Churn rate", "1.9%", "0.2%", "filter", false)]),
    mk("Row", "Panels", { width: "100%", gap: "20px", alignItems: "stretch" }, [
      surf("Chart card", { flex: "2", gap: "20px", padding: "28px", borderRadius: "14px" }, [mk("Row", "Chart head", { justifyContent: "space-between", alignItems: "center", width: "100%" }, [h("Revenue growth", { fontSize: "18px", fontWeight: "700" }, "Chart title"), mk("Row", "Range", { gap: "2px", padding: "3px", borderRadius: "10px", borderWidth: "1px", borderColor: "#26262e", background: "#0e0e12" }, [seg("7D", false), seg("30D", false), seg("12M", true)])]), mk("Row", "Bars", { gap: "14px", alignItems: "flex-end", height: "250px", width: "100%" }, bars)]),
      surf("Activity card", { flex: "1", gap: "2px", padding: "28px", borderRadius: "14px" }, [h("Recent activity", { fontSize: "18px", fontWeight: "700", padding: "0 0 8px" }, "List title"), act("check", "Launch checklist done", "All 12 tasks completed", "2m", false), act("mail", "New message", "Sam replied to your note", "1h", false), act("user", "Teammate joined", "Priya accepted the invite", "3h", false), act("chart", "Weekly report ready", "Traffic is up 8.2%", "1d", true)]),
    ]),
    surf("Transactions card", { width: "100%", gap: "4px", padding: "28px", borderRadius: "14px" }, [
      mk("Row", "Table head", { width: "100%", justifyContent: "space-between", alignItems: "center", padding: "0 0 10px" }, [h("Recent transactions", { fontSize: "18px", fontWeight: "700" }, "Table title"), btnS("Export CSV")]),
      mk("Row", "Columns", { width: "100%", alignItems: "center", gap: "16px", padding: "10px 0" }, [th("CUSTOMER", false, "1.4"), th("PLAN"), t("AMOUNT", { fontSize: "11px", fontWeight: "700", letterSpacing: "0.07em", color: "#6d6d78", flex: "0 0 90px", textAlign: "right" }, "Col amount"), t("STATUS", { fontSize: "11px", fontWeight: "700", letterSpacing: "0.07em", color: "#6d6d78", flex: "0 0 90px", textAlign: "right" }, "Col status"), th("DATE", true)]),
      txn("Northbeam Inc.", "sara@northbeam.io", "Enterprise", "$4,800.00", true, "Dec 1"),
      txn("Orbital Labs", "daniel@orbital.dev", "Growth", "$79.00", true, "Dec 1"),
      txn("Helix Studio", "anika@helix.co", "Growth", "$79.00", false, "Nov 30"),
      txn("Vantage Group", "ops@vantage.com", "Enterprise", "$6,200.00", true, "Nov 30"),
    ]),
  ]), "dashboard");
}

function projectsView(name: string, ini: string, names: string[]): ForgeNode {
  const tones = [["#2f2f45", "#101014"], ["#1b1b21", "#0a0a0d"], ["#101014", "#2f2f45"]];
  const angles = ["135deg", "160deg", "115deg"];
  const glyphs = ["chart", "layers", "globe", "star", "zap", "box"];
  const radii = ["14px", "18px", "12px"];
  const card = (n: string, i: number) => surf("Project " + n, { padding: "0px", gap: "0px", overflow: "hidden", borderRadius: radii[i % 3] }, [
    mk("Row", "Cover", { width: "100%", height: "150px", padding: "16px", alignItems: "flex-start", justifyContent: "space-between", background: `linear-gradient(${angles[i % 3]}, ${tones[i % 3][0]} 0%, ${tones[i % 3][1]} 100%)` }, [tile(glyphs[i % glyphs.length], 34), i % 3 === 1 ? mk("Badge", "Cover tag", {}, [], { text: "New" }) : mk("Box", "Spacer", { width: "1px", height: "1px" }, [])]),
    mk("Stack", "Details", { padding: "20px", gap: "10px" }, [mk("Row", "Head", { justifyContent: "space-between", alignItems: "center" }, [h(n, { fontSize: "17px", fontWeight: "700" }, "Project name"), mk("Badge", "Status", {}, [], { text: i % 3 === 0 ? "Live" : i % 3 === 1 ? "In review" : "Draft" })]), lbl(`Updated ${i + 1} day${i ? "s" : ""} ago`, { fontSize: "13px" }, "Updated")]),
  ]);
  return view(appShell(name, "projects", ini, [pageHead("Projects", "Everything your team is working on.", go(btnP("New project"), "projects")), mk("Grid", "Project cards", { width: "100%", gridColumns: "3", gap: "20px" }, names.slice(0, 6).map(card))]), "projects");
}

function settingsView(name: string, ini: string): ForgeNode {
  const tab = (l: string, on = false) => mk("Row", "Tab " + l, { padding: "10px 14px", borderRadius: "10px", background: on ? "#1b1b21" : "transparent" }, [t(l, { fontSize: "14px", fontWeight: on ? "700" : "500", color: on ? "#f2f2f4" : "#8a8a93" }, "Tab label")]);
  const field = (l: string, p: string) => mk("Stack", "Field " + l, { gap: "8px", width: "100%" }, [t(l, { fontSize: "13px", fontWeight: "600", color: "#c9c9d2" }, "Field label"), mk("Input", "Input " + l, {}, [], { placeholder: p })]);
  const toggle = (l: string, sub: string, on: boolean) => mk("Row", "Toggle " + l, { width: "100%", justifyContent: "space-between", alignItems: "center" }, [mk("Stack", "Texts", { gap: "2px" }, [t(l, { fontSize: "15px", fontWeight: "600", color: "#f2f2f4" }, "Toggle title"), t(sub, { fontSize: "13px", color: "#8a8a93" }, "Toggle detail")]), mk("Row", "Switch", { width: "44px", height: "26px", padding: "3px", borderRadius: "999px", background: on ? "#f3f3f5" : "#26262e", justifyContent: on ? "flex-end" : "flex-start", alignItems: "center" }, [mk("Box", "Knob", { width: "20px", height: "20px", borderRadius: "999px", background: on ? "#0a0a0c" : "#8a8a93" })])]);
  return view(appShell(name, "settings", ini, [pageHead("Settings", "Manage your profile and preferences."), mk("Row", "Settings body", { width: "100%", gap: "28px", alignItems: "flex-start" }, [
    mk("Stack", "Tabs", { width: "200px", gap: "4px" }, [tab("Profile", true), tab("Team"), tab("Billing"), tab("Notifications"), tab("Security")]),
    mk("Stack", "Panels", { flex: "1", gap: "20px" }, [
      surf("Profile card", { gap: "18px", padding: "28px" }, [h("Profile", { fontSize: "18px", fontWeight: "700" }, "Card title"), mk("Row", "Name row", { gap: "16px", width: "100%" }, [field("Full name", "Your account"), field("Email address", "")]), field("Company", name), mk("Row", "Actions", { gap: "10px" }, [btnP("Save changes"), btnS("Cancel")])]),
      surf("Notifications card", { gap: "20px", padding: "28px" }, [h("Notifications", { fontSize: "18px", fontWeight: "700" }, "Card title"), toggle("Weekly summary", "A short email every Monday.", true), toggle("Product updates", "New features and improvements.", true), toggle("Security alerts", "Sign-ins from new devices.", false)]),
    ]),
  ])]), "settings");
}

function authView(kind: "signin" | "signup", name: string, dest = "dashboard"): ForgeNode {
  const up = kind === "signup";
  const f = (p: string) => mk("Input", "Field " + p, { width: "100%" }, [], { placeholder: p });
  return view(mk("Section", up ? "Sign up" : "Sign in", { ...KIT.SEC, minHeight: "760px", justifyContent: "center", alignItems: "center", background: "radial-gradient(70% 70% at 50% 0%, #1b1b21 0%, #0a0a0d 100%)" }, [
    surf("Auth card", { width: "420px", maxWidth: "100%", padding: "36px", gap: "16px", boxShadow: "0 30px 80px rgba(0,0,0,0.5)" }, [
      mk("Row", "Brand", { gap: "10px", alignItems: "center" }, [mk("Box", "Logo mark", { width: "30px", height: "30px", borderRadius: "9px", background: "#f3f3f5" }), t(name, { fontSize: "18px", fontWeight: "800", letterSpacing: "-0.02em", color: "#f2f2f4" }, "Brand name")]),
      h(up ? "Create your account" : "Welcome back", { fontSize: "28px", fontWeight: "800", letterSpacing: "-0.02em" }, "Title"),
      lbl(up ? "Start free. No credit card needed." : "Log in to continue to your workspace.", {}, "Intro"),
      ...(up ? [f("Full name")] : []), f("Email"), f("Password"),
      go(btnP(up ? "Create account" : "Log in"), dest),
      go(lbl(up ? "Already have an account? Log in" : "New here? Create an account", { fontSize: "14px", textAlign: "center" }, "Switch link"), up ? "signin" : "signup"),
    ]),
  ]), kind);
}

/** Three numbered steps, a section the default orders rotate in. */
function stepsSection(): ForgeNode {
  const step = (n: string, a: string, b: string) => mk("Stack", "Step " + n, { flex: "1", gap: "10px", alignItems: "flex-start" }, [
    mk("Box", "Step number", { width: "44px", height: "44px", borderRadius: "999px", display: "flex", alignItems: "center", justifyContent: "center", background: "#1b1b21", borderWidth: "1px", borderColor: "#26262e" }, [t(n, { fontSize: "17px", fontWeight: "800", color: "#f2f2f4" }, "Number")]),
    h(a, { fontSize: "19px", fontWeight: "700" }, "Step title"), lbl(b, { fontSize: "15px" }, "Step text"),
  ]);
  return mk("Section", "Steps", { ...KIT.SEC } as Styles, [
    eyebrow("How it works"), ttl("Up and running in three steps", "40px", { textAlign: "center" }),
    mk("Row", "Steps row", { ...WRAP, gap: "32px", marginTop: "12px", alignItems: "flex-start" }, [step("1", "Create your space", "Sign up and name your project. It takes a minute."), step("2", "Invite your team", "Share one link. Everyone lands in the same place."), step("3", "Ship together", "Plan, build and launch without switching tools.")]),
  ]);
}
/** One big centered sentence: the quiet editorial break between busier sections. */
function statementSection(): ForgeNode {
  return mk("Section", "Statement", { ...KIT.SEC, padding: "96px 40px" } as Styles, [
    mk("Heading", "Statement", { fontSize: "44px", fontWeight: "700", letterSpacing: "-0.02em", lineHeight: "1.2", color: "#f2f2f4", textAlign: "center", maxWidth: "900px" }, [], { text: "We believe good tools get out of the way, so your team can do the best work of its life.", level: "h2" }),
  ]);
}
/** Drop the framed product window from a hero (a type-only hero reads as a different product). */
function dropVisual(n: ForgeNode): void {
  n.children = n.children.filter((c) => c.name !== "Product visual" && c.name !== "Hero visual");
  n.children.forEach(dropVisual);
}

/** Copy tones: keyed on the default strings, applied after the caller's own strings so theirs always win. */
const TONES: Record<ToneKey, Record<string, string>> = {
  plain: {
    "Build something people love": "Build your product in one place",
    "Ship your product faster, together": "Ship your product from one place",
    "Everything you need, nothing you don't": "What you get",
    "Why teams switch": "Features",
    "See what changed, the moment it changes": "Reports that stay current",
    "Simple, honest pricing": "Pricing",
    "Loved by makers": "What customers say",
    "Questions, answered": "Common questions",
    "Ready to start?": "Get started",
    "Join today. No credit card needed.": "Free to start.",
    "Up and running in three steps": "Three steps to launch",
    "Get the monthly digest": "Newsletter",
  },
  playful: {
    "Build something people love": "Make something people can't put down",
    "Ship your product faster, together": "Ship faster, high-five later",
    "Everything you need, nothing you don't": "All the good stuff, none of the bloat",
    "Why teams switch": "Why teams jump ship",
    "Three reasons teams pick us.": "Three reasons teams pick us (and stick around).",
    "See what changed, the moment it changes": "See what changed the second it changes",
    "Simple, honest pricing": "Pricing without the fine print",
    "Loved by makers": "People are talking",
    "Questions, answered": "Questions? Answers.",
    "Ready to start?": "Ready when you are!",
    "Join today. No credit card needed.": "Join today. No credit card, no strings.",
    "Up and running in three steps": "Three steps and you're in",
    "Get the monthly digest": "The good stuff, monthly",
    "Get started free": "Let's go!",
    "Start free": "Let's go!",
  },
  formal: {
    "Build something people love": "A better way to build, together",
    "Ship your product faster, together": "Bring your team's work into one place",
    "Everything you need, nothing you don't": "Everything your team requires",
    "Why teams switch": "Why teams choose us",
    "Three reasons teams pick us.": "Three reasons organisations choose us.",
    "See what changed, the moment it changes": "Insight the moment it matters",
    "Simple, honest pricing": "Straightforward pricing",
    "Loved by makers": "Trusted by teams",
    "Questions, answered": "Frequently asked questions",
    "Ready to start?": "Begin today",
    "Join today. No credit card needed.": "Join today. No credit card required.",
    "Up and running in three steps": "A straightforward process",
    "Get the monthly digest": "Stay informed",
    "Get started free": "Get started",
    "Start free": "Get started",
  },
  bold: {
    "Build something people love": "Build the thing everyone talks about",
    "Ship your product faster, together": "Ship faster than your competitors",
    "Everything you need, nothing you don't": "Everything you need. Nothing you don't.",
    "Why teams switch": "Why winners switch",
    "Three reasons teams pick us.": "Three reasons the best teams pick us.",
    "See what changed, the moment it changes": "Know the moment anything moves",
    "Simple, honest pricing": "Honest pricing. No games.",
    "Loved by makers": "Loved by the obsessed",
    "Questions, answered": "No dumb questions",
    "Ready to start?": "Let's build",
    "Up and running in three steps": "Three steps. Zero friction.",
    "Get the monthly digest": "Never miss a release",
    "Get started free": "Start now",
    "Start free": "Start now",
  },
  editorial: {
    "Build something people love": "Tools for teams who care about craft",
    "Ship your product faster, together": "Where good products take shape",
    "Everything you need, nothing you don't": "Considered, down to the last detail",
    "Three reasons teams pick us.": "Three reasons, plainly put.",
    "See what changed, the moment it changes": "Clarity, the moment things change",
    "Simple, honest pricing": "Fair, simple pricing",
    "Loved by makers": "Kind words",
    "Ready to start?": "Start something good",
    "Up and running in three steps": "A calm, simple process",
    "Get the monthly digest": "The monthly letter",
    "Get started free": "Begin for free",
    "Start free": "Begin for free",
  },
  technical: {
    "Build something people love": "One platform for your whole stack",
    "Ship your product faster, together": "Ship faster with less overhead",
    "Everything you need, nothing you don't": "Built for real workloads",
    "Why teams switch": "Why engineers switch",
    "Three reasons teams pick us.": "Three reasons engineering teams pick us.",
    "See what changed, the moment it changes": "Observe changes as they happen",
    "Simple, honest pricing": "Usage-friendly pricing",
    "Loved by makers": "In production, trusted",
    "Questions, answered": "Answers, documented",
    "Ready to start?": "Deploy your idea",
    "Up and running in three steps": "Zero to production in three steps",
    "Get the monthly digest": "Changelog, monthly",
    "Get started free": "Start building",
    "Start free": "Start building",
  },
};

export function buildPlatform(p: PlatformParams): ForgeNode {
  const industry = resolveIndustry(p);
  if (industry) return buildIndustryPlatform(p, industry);
  const name = (p.name || "Product").trim().slice(0, 40);
  const hs = hashOf(name.toLowerCase());
  const look = p.look && LOOKS[p.look] ? LOOKS[p.look] : null;
  const palReq = p.palette && PALETTES[p.palette] ? p.palette : undefined;
  const mode = palReq ? PALETTES[palReq].mode : p.mode ? (p.mode === "light" ? "light" : "dark") : look ? look.mode : "dark";
  const palChoices = PAL_ORDER.filter((n2) => PALETTES[n2].mode === mode);
  const palName = palReq ?? (look && PALETTES[look.palette].mode === mode ? look.palette : palChoices[(hs >>> 19) % palChoices.length]);
  const accent = p.accent && HEX.test(p.accent) ? p.accent.toLowerCase() : PALETTES[palName].accent;
  const heroKind = p.hero ?? look?.hero ?? (hs % 2 ? "split" : "center");
  const fontKind = p.font && FONT_SETS[p.font] ? p.font : look ? look.font : (["sans", "grotesk", "serif", "grotesk"] as const)[(hs >>> 3) % 4];
  const radiusKind = p.radius && RADIUS_K[p.radius] ? p.radius : look ? look.radius : (["soft", "round", "sharp"] as const)[(hs >>> 5) % 3];
  const order = (p.layout?.filter((x) => SECTION_IDS.includes(x)).length ? p.layout!.filter((x) => SECTION_IDS.includes(x)) : look?.layout ?? ORDERS[(hs >>> 7) % ORDERS.length]);
  const featKind = p.features_layout ?? look?.features ?? (["cards", "rows", "bento", "cards"] as const)[(hs >>> 9) % 4];
  const quoteKind = p.quotes_layout ?? look?.quotes ?? ((hs >>> 11) % 2 ? "feature" : "grid");
  const heroStyle = p.hero_style ?? look?.heroStyle ?? (["glow", "plain", "glow", "left"] as const)[(hs >>> 13) % 4];
  const densityKind = p.density ?? look?.density ?? "normal";
  const toneKind: ToneKey = p.tone && TONES[p.tone] ? p.tone : look ? look.tone : (["plain", "playful", "formal", "bold", "editorial", "technical"] as const)[(hs >>> 15) % 6];
  const heroVisual = p.hero_visual ?? look?.heroVisual ?? ((hs >>> 17) % 3 === 0 ? "none" : "window");
  const ini = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "Y";
  const m = new Map<string, string>();
  if (p.tagline) { m.set("Build something people love", p.tagline.slice(0, 120)); m.set("Ship your product faster, together", p.tagline.slice(0, 120)); }
  m.set("Trusted by 12,000 teams", "Free to start"); m.set("Rated 4.9 out of 5 by customers", "Free to start, no card needed");
  if (p.description) { m.set("Plan, build and ship everything your team needs in one place.", p.description.slice(0, 220)); m.set("One place for plans, files and decisions, so the whole team moves in the same direction.", p.description.slice(0, 220)); }
  (p.features ?? []).slice(0, 3).forEach((f, i) => { const o = [["Fast", "Loads in a blink on any device, even on a slow connection."], ["Secure", "Your data stays yours, with access you control per person."], ["Flexible", "Fits the way your team already works, from day one."]][i]; m.set(o[0], f.title); m.set(o[1], f.body); });
  (p.stats ?? []).slice(0, 4).forEach((s, i) => { const o = [["12k+", "Customers"], ["99.9%", "Uptime"], ["4.9/5", "Rating"], ["24/7", "Support"]][i]; m.set(o[0], s.value); m.set(o[1], s.label); });
  (p.testimonials ?? []).slice(0, 3).forEach((q, i) => { const o = [["Amina K.", "Founder", "\u201CWe shipped our landing page in an afternoon.\u201D"], ["Youssef H.", "Designer", "\u201CFinally a builder that respects good typography.\u201D"], ["Mariam A.", "Engineer", "\u201CThe exported code is clean enough to keep.\u201D"]][i]; m.set(o[0], q.name); m.set(o[1], q.role); m.set(o[2], "\u201C" + q.quote.replace(/[\u201C\u201D"]/g, "") + "\u201D"); });
  if (p.logos?.length) { m.set("Built for", "Trusted by teams at"); ["Startups", "Agencies", "Studios", "Teams", "Creators"].forEach((o, i) => { if (p.logos![i]) m.set(o, p.logos![i]); }); }

  const builders: Record<string, () => ForgeNode> = { hero: heroKind === "split" ? KIT.heroSplit : KIT.hero, logos: KIT.logoCloud, features: featKind === "rows" ? featuresRows : featKind === "bento" ? featuresBento : KIT.features, spotlight: KIT.spotlight, stats: KIT.stats, steps: stepsSection, statement: statementSection, testimonials: quoteKind === "feature" ? quotesFeature : KIT.testimonials, pricing: KIT.pricing, faq: KIT.faq, newsletter: KIT.newsletter, cta: KIT.cta };
  const home: ForgeNode[] = order.filter((id) => id !== "logos" || p.logos?.length).map((id) => builders[id]());
  const pricingView: ForgeNode[] = [KIT.pricing(), KIT.faq()];
  const nav = KIT.navbar(); const foot = KIT.footer();
  const projects = p.projects?.length ? p.projects : ["Website redesign", "Mobile app", "Customer portal", "Analytics", "Onboarding flow", "Help center"];

  // plans
  const planFix = (s: ForgeNode) => {
    if (!p.plans?.length) return;
    const defs = [["Free", "$0", "forever", ["1 project", "Community help"]], ["Pro", "$12", "per month", ["Unlimited projects", "Priority help", "Export code"]], ["Team", "$29", "per seat, per month", ["Everything in Pro", "Shared workspace", "Roles and audit log"]]] as const;
    p.plans.slice(0, 3).forEach((pl, i) => { const d = defs[i]; const mm = new Map<string, string>([[d[0], pl.name], [d[1], pl.price], [d[2], pl.per ?? "per month"], ["Choose " + d[0], "Choose " + pl.name]]); d[3].forEach((f, j) => mm.set(f, pl.features[j] ?? f)); setText(s, mm); });
  };
  [...home, ...pricingView].forEach(planFix);

  const heroBtns = (s: ForgeNode) => walk(s, (n) => { if (n.name === "Talk to sales") { n.props = { ...n.props, text: "See pricing" }; go(n, "pricing"); } if (n.name === "Get started free" || n.name === "Start free") go(n, "signup"); if (n.name === "See how it works") { n.props = { ...n.props, text: "See pricing" }; go(n, "pricing"); } if (n.name.startsWith("Choose ")) go(n, "signup"); });
  [...home, ...pricingView].forEach(heroBtns);
  { const hs0 = home.find((x) => x.name.startsWith("Hero")); if (hs0) heroLook(hs0, heroStyle); }
  if (heroVisual === "none") home.forEach(dropVisual);
  home.forEach((s) => view(s, "home")); pricingView.forEach((s) => view(s, "pricing"));
  const hv = (n: ForgeNode) => { n.props = { ...n.props, view: "home|pricing|signin|signup" }; return n; };
  hv(nav); hv(foot);
  // navbar wiring
  const link = (old: string, text: string, to: string) => { const n = find(nav, "Link " + old); if (n) { n.props = { ...n.props, text }; go(n, to); } };
  link("Product", "Home", "home"); link("Pricing", "Pricing", "pricing"); link("Docs", "Dashboard", "dashboard"); link("Blog", "Projects", "projects");
  const login = find(nav, "Log in"); if (login) go(login, "signin");
  const gs = find(nav, "Get started"); if (gs) go(gs, "signup");
  const logo = find(nav, "Logo"); if (logo) go(logo, "home");
  const allMarketing = [...home, ...pricingView, nav, foot];
  m.set("Brand", name);
  allMarketing.forEach((s) => setText(s, m));
  { const tmap = new Map<string, string>(Object.entries(TONES[toneKind])); allMarketing.forEach((s) => setText(s, tmap)); }
  walk(foot, (n) => { if (n.name === "Copyright") n.props = { ...n.props, text: `\u00A9 2026 ${name}. All rights reserved.` }; });
  walk(nav, (n) => { if (n.name === "Logo") n.props = { ...n.props, text: name }; });

  const page: ForgeNode = { id: "page_root", type: "Page", name: name, props: { view0: "home" }, style: { ...ELEMENTS.Page.defaults.style, display: "flex", flexDirection: "column", fontFamily: "Inter, system-ui, sans-serif" }, children: [nav, ...home, ...pricingView, authView("signin", name), authView("signup", name), dashboard(name, ini), projectsView(name, ini, projects), settingsView(name, ini), foot] };
  const map = palette(palName, accent);
  let out = recolor(page, map, mode, accent);
  out = applyDensity(applyRadius(applyFont(out, fontKind), radiusKind), densityKind);
  out.props = { ...out.props, kitMode: mode, kitPalette: palName, kitAccent: accent, kitFont: fontKind, kitRadius: radiusKind, kitLook: p.look ?? "", kitTone: toneKind };
  out.style = { ...out.style, background: map["#0a0a0d"], color: map["#f2f2f4"] ?? "#f2f2f4" };
  return out;
}

/* ------------------------------------------------------------------ */
/* Industry bundles: restaurant, store, devtool.                       */
/* Each bundle owns its screens, sections and full copy deck, so no    */
/* SaaS filler ever leaks into a non-SaaS product. The saas path above */
/* is untouched and stays byte-identical.                              */
/* ------------------------------------------------------------------ */

type Industry = "restaurant" | "store" | "devtool";

function resolveIndustry(p: PlatformParams): Industry | null {
  const v = p.industry;
  if (v === "saas") return null;
  if (v === "restaurant" || v === "store" || v === "devtool") return v;
  const hay = `${p.name} ${p.tagline ?? ""} ${p.description ?? ""}`.toLowerCase();
  if (/\b(restaurant|food|menu|cafe|coffee|kitchen|dining|bistro|eatery|grill|sushi|pizza|bakery|brunch|ramen|taco)\b/.test(hay)) return "restaurant";
  if (/\b(shop|store|fashion|clothing|apparel|boutique|sneaker|jewel|furniture|thrift|vintage)\b/.test(hay)) return "store";
  if (/\b(api|sdk|developers?|deploy|devtool|infra|database|monitoring|observability|hosting)\b/.test(hay)) return "devtool";
  return null;
}

type DeckItem = { title: string; body: string; price: string };
type Deck = {
  badge: string; heroTitle: string; heroSub: string; cta1: string; cta1to: string; cta2: string; cta2to: string;
  links: [string, string][];
  items: DeckItem[]; stats: { value: string; label: string }[];
  features: { title: string; body: string; icon: string }[];
  quotes: { name: string; role: string; quote: string }[];
  tagline: string; cols: [string, string[]][];
  bandTitle: string; bandSub: string; bandBtn: string; bandTo: string;
  statement: string; hours: [string, string][]; addr: string; phone: string;
  menuGroups: [string, DeckItem[]][];
  docsSteps: { title: string; body: string; code: string }[];
  plans: { name: string; price: string; per: string; features: string[]; popular?: boolean }[];
};

const DECKS: Record<Industry, Deck> = {
  restaurant: {
    badge: "Now booking", heroTitle: "Dinner worth dressing up for", heroSub: "Seasonal cooking from live fire, poured with natural wine.",
    cta1: "Reserve a table", cta1to: "contact", cta2: "See the menu", cta2to: "menu",
    links: [["Home", "home"], ["Menu", "menu"], ["Gallery", "gallery"], ["About", "about"]],
    items: [
      { title: "Wood-fired octopus", body: "Charred lemon, smoked paprika, herb oil", price: "$28" },
      { title: "Hand-cut tagliatelle", body: "Brown butter, aged parmesan, black pepper", price: "$24" },
      { title: "Dry-aged duck breast", body: "Cherry jus, roasted endive, thyme", price: "$36" },
    ],
    stats: [{ value: "18 yrs", label: "In the neighborhood" }, { value: "42", label: "Seats" }, { value: "4.9/5", label: "Guest rating" }, { value: "120+", label: "Wines poured" }],
    features: [],
    quotes: [
      { name: "Lina R.", role: "Regular since 2019", quote: "The tasting menu is the best evening in the city, full stop." },
      { name: "Omar S.", role: "Food writer", quote: "Fire, acid, patience. This kitchen understands all three." },
      { name: "Grace T.", role: "First-time guest", quote: "Booked for the room, coming back for the octopus." },
    ],
    tagline: "Live-fire cooking, natural wine.",
    cols: [["Visit", ["Hours", "Find us", "Reservations"]], ["Kitchen", ["Menu", "Wine list", "Private dining"]], ["Follow", ["Instagram", "Facebook", "Newsletter"]]],
    bandTitle: "Friday fills up fast", bandSub: "Tables for two to twelve, from 5pm.", bandBtn: "Reserve a table", bandTo: "contact",
    statement: "We cook over olive-wood fire, buy from eleven farms we can name, and change the menu when the market tells us to.",
    hours: [["Mon - Thu", "5pm - 11pm"], ["Fri - Sat", "5pm - 1am"], ["Sunday", "5pm - 10pm"]],
    addr: "14 Harbor Lane, Old Town", phone: "+1 (555) 014-2233",
    menuGroups: [
      ["Starters", [
        { title: "Wood-fired octopus", body: "Charred lemon, smoked paprika, herb oil", price: "$28" },
        { title: "Burrata & blood orange", body: "Basil oil, sea salt, grilled bread", price: "$19" },
        { title: "Bone marrow toast", body: "Parsley salad, capers, lemon", price: "$21" },
      ]],
      ["Mains", [
        { title: "Hand-cut tagliatelle", body: "Brown butter, aged parmesan, black pepper", price: "$24" },
        { title: "Dry-aged duck breast", body: "Cherry jus, roasted endive, thyme", price: "$36" },
        { title: "Whole sea bream", body: "Fennel, green olive, saffron butter", price: "$42" },
      ]],
      ["Desserts", [
        { title: "Burnt basque cheesecake", body: "Salted caramel, toasted buckwheat", price: "$14" },
        { title: "Chocolate & olive oil", body: "Sea salt, amarena cherries", price: "$13" },
        { title: "Fig leaf panna cotta", body: "Honey, roasted figs", price: "$12" },
      ]],
    ],
    docsSteps: [], plans: [],
  },
  store: {
    badge: "New season drop", heroTitle: "Everyday pieces, made properly", heroSub: "Organic cotton, recycled wool and honest prices, made in small batches.",
    cta1: "Shop new arrivals", cta1to: "shop", cta2: "Our story", cta2to: "about",
    links: [["Home", "home"], ["Shop", "shop"], ["About", "about"], ["Contact", "contact"]],
    items: [
      { title: "Everyday Tote", body: "Heavyweight organic canvas, brass hardware", price: "$86" },
      { title: "Linen Overshirt", body: "Garment-dyed, corozo buttons", price: "$120" },
      { title: "Ribbed Merino Beanie", body: "Recycled merino blend", price: "$42" },
      { title: "Trail Sneaker", body: "Recycled upper, natural rubber sole", price: "$130" },
    ],
    stats: [{ value: "4.8/5", label: "6,200 reviews" }, { value: "32k", label: "Orders shipped" }, { value: "45-day", label: "Free returns" }, { value: "100%", label: "Organic cotton" }],
    features: [],
    quotes: [
      { name: "Maya P.", role: "Verified buyer", quote: "The overshirt has outlived three jackets that cost twice as much." },
      { name: "Dan K.", role: "Verified buyer", quote: "Fast shipping, zero plastic in the box, perfect fit." },
      { name: "Sofia L.", role: "Verified buyer", quote: "Bought the tote for work. Now I own three." },
    ],
    tagline: "Considered goods for daily wear.",
    cols: [["Shop", ["New arrivals", "Essentials", "Gift cards"]], ["Company", ["About", "Stores", "Contact"]], ["Help", ["Shipping", "Returns", "Size guide"]]],
    bandTitle: "The drop sells out", bandSub: "Small batches. When it is gone, it is gone.", bandBtn: "Shop new arrivals", bandTo: "shop",
    statement: "We make a short list of things, from fibers we can trace, in factories we visit, and we repair anything we ever sold.",
    hours: [["Mon - Sat", "10am - 8pm"], ["Sunday", "11am - 6pm"]],
    addr: "220 Mercer Street", phone: "+1 (555) 902-1187",
    menuGroups: [], docsSteps: [], plans: [],
  },
  devtool: {
    badge: "v2.4 is generally available", heroTitle: "One API, every deploy", heroSub: "Preview, ship and observe from a single endpoint. Your first deploy is one push away.",
    cta1: "Start building", cta1to: "signup", cta2: "Read the docs", cta2to: "docs",
    links: [["Home", "home"], ["Pricing", "pricing"], ["Docs", "docs"]],
    items: [],
    stats: [{ value: "99.99%", label: "Uptime SLA" }, { value: "38ms", label: "Median response" }, { value: "12k+", label: "Developers" }, { value: "4.2k", label: "GitHub stars" }],
    features: [
      { title: "Type-safe SDKs", body: "Generated clients for TypeScript, Python and Go, always in sync with the API.", icon: "code" },
      { title: "Preview deploys", body: "Every push gets its own URL in about four seconds.", icon: "arrow-up" },
      { title: "Observability", body: "Traces, logs and metrics without another vendor.", icon: "chart" },
    ],
    quotes: [
      { name: "Priya N.", role: "Staff engineer", quote: "We deleted 400 lines of CI glue the week we moved." },
      { name: "Tom W.", role: "Solo founder", quote: "The free tier carried my launch. The paid tier was an easy yes." },
      { name: "Aya B.", role: "Platform lead", quote: "Previews changed how our team reviews work, not just code." },
    ],
    tagline: "Infrastructure that stays out of the way.",
    cols: [["Product", ["Features", "Pricing", "Changelog"]], ["Developers", ["Documentation", "API reference", "Status"]], ["Company", ["About", "Blog", "Contact"]]],
    bandTitle: "Deploy in the next five minutes", bandSub: "Free tier, no card. Your first preview is one push away.", bandBtn: "Start building", bandTo: "signup",
    statement: "We got tired of gluing five tools together to ship one site, so we built the one we wanted.",
    hours: [], addr: "", phone: "",
    menuGroups: [],
    docsSteps: [
      { title: "Install", body: "One package, no config to start.", code: "npm install acme" },
      { title: "Init", body: "Point it at your repo once.", code: "acme init" },
      { title: "Ship", body: "Every push gets a preview URL.", code: "git push" },
    ],
    plans: [
      { name: "Hobby", price: "$0", per: "forever", features: ["3 projects", "Community support"] },
      { name: "Pro", price: "$20", per: "per month", features: ["Unlimited previews", "Usage-based pricing", "Email support"], popular: true },
      { name: "Team", price: "$49", per: "per seat, per month", features: ["SSO and audit log", "Shared environments", "Priority support"] },
    ],
  },
};

function buildIndustryPlatform(p: PlatformParams, ind: Industry): ForgeNode {
  const name = (p.name || "Product").trim().slice(0, 40);
  const deck = DECKS[ind];
  const palReq = p.palette && PALETTES[p.palette] ? p.palette : undefined;
  const palName = palReq ?? (ind === "restaurant" ? "ember" : ind === "store" ? "cream" : "graphite");
  const mode = PALETTES[palName].mode;
  const accent = p.accent && HEX.test(p.accent) ? p.accent.toLowerCase() : PALETTES[palName].accent;
  const fontKind = p.font && FONT_SETS[p.font] ? p.font : ind === "restaurant" ? "playfair" : ind === "store" ? "grotesk" : "mono";
  const radiusKind = p.radius && RADIUS_K[p.radius] ? p.radius : ind === "store" ? "round" : "soft";
  const densityKind = p.density ?? "normal";
  const imgs = (p.images ?? []).filter((u) => typeof u === "string" && /^https?:\/\//.test(u)).slice(0, 10);
  const img = (i: number) => (imgs.length ? imgs[i % imgs.length] : undefined);
  const heroTitle = (p.tagline || deck.heroTitle).slice(0, 120);
  const heroSub = (p.description || deck.heroSub).slice(0, 220);
  const items: DeckItem[] = p.items?.length ? p.items.map((x) => ({ title: x.title, body: x.body, price: x.price ?? "" })) : deck.items;
  const stats = p.stats?.length ? p.stats : deck.stats;
  const quotes = p.testimonials?.length ? p.testimonials : deck.quotes;
  const features = p.features?.length ? p.features.map((f, i) => ({ title: f.title, body: f.body, icon: f.icon ?? deck.features[i % deck.features.length]?.icon ?? "star" })) : deck.features;

  /* image slot: a real <img> when src is given, else a designed art slot. Never labeled placeholder. */
  const slot = (label: string, height: string, src: string | undefined, fit: "cover" | "contain" = "cover", icon = "image", tone = 0): ForgeNode => {
    const bg = `linear-gradient(${["150deg", "125deg", "168deg"][tone % 3]}, #2f2f45 0%, #101014 100%)`;
    if (src) return mk("Image", label, { width: "100%", height, borderRadius: "12px", background: bg, objectFit: fit }, [], { src, alt: label });
    return mk("Row", label, { width: "100%", height, borderRadius: "12px", background: bg, alignItems: "center", justifyContent: "center" }, [mk("Icon", label + " mark", { width: "28px", height: "28px", color: "#47476a" }, [], { name: icon })]);
  };

  const navI = (): ForgeNode => mk("Row", "Navbar", { width: "100%", padding: "18px 40px", alignItems: "center", gap: "32px", borderColor: "#26262e", borderBottomWidth: "1px", background: "#0a0a0d" }, [
    go(t(name, { fontSize: "19px", fontWeight: "800", letterSpacing: "-0.02em", color: "#f2f2f4" }, "Logo"), "home"),
    mk("Row", "Links", { gap: "28px", marginLeft: "12px" }, deck.links.map(([label, to]) => go(t(label, { fontSize: "14px", fontWeight: "500", color: "#a8a8b2" }, "Link " + label), to))),
    mk("Row", "Actions", { marginLeft: "auto", gap: "14px", alignItems: "center" }, [go(t("Log in", { fontSize: "14px", fontWeight: "500", color: "#d5d5dc" }, "Log in"), "signin"), go(btnP(deck.cta1), deck.cta1to)]),
  ]);

  const footI = (): ForgeNode => {
    const col = (h2: string, links: string[]) => mk("Stack", "Column " + h2, { gap: "10px", flex: "1" }, [t(h2, { fontSize: "13px", fontWeight: "700", color: "#f2f2f4" }, "Heading"), ...links.map((x) => t(x, { fontSize: "14px", color: "#8a8a93" }, "Link " + x))]);
    return mk("Row", "Footer", { width: "100%", padding: "48px 40px", gap: "40px", borderColor: "#26262e", borderTopWidth: "1px", background: "#0a0a0d", alignItems: "flex-start" }, [
      mk("Stack", "Brand block", { gap: "8px", flex: "2" }, [t(name, { fontSize: "19px", fontWeight: "800", letterSpacing: "-0.02em", color: "#f2f2f4" }, "Logo"), lbl(deck.tagline, { fontSize: "14px" }, "Tagline"), lbl(`\u00A9 2026 ${name}. All rights reserved.`, { fontSize: "13px" }, "Copyright")]),
      ...deck.cols.map(([h2, links]) => col(h2, links)),
    ]);
  };

  const heroI = (visual: ForgeNode): ForgeNode => mk("Section", "Hero", { ...SEC, padding: "84px 40px", gap: "0px", background: "radial-gradient(70% 60% at 50% 0%, #1b1b21 0%, #0a0a0d 100%)" }, [
    mk("Row", "Hero split", { width: "100%", maxWidth: "1180px", gap: "48px", alignItems: "center" }, [
      mk("Stack", "Hero copy", { flex: "1", gap: "22px", alignItems: "flex-start" }, [
        eyebrow(deck.badge),
        ttl(heroTitle, "56px", { maxWidth: "560px" }),
        lbl(heroSub, { fontSize: "18px", maxWidth: "480px" }, "Subtitle"),
        mk("Row", "Buttons", { gap: "12px", marginTop: "6px" }, [go(btnP(deck.cta1), deck.cta1to), go(btnS(deck.cta2), deck.cta2to)]),
      ]),
      mk("Box", "Hero visual", { flex: "1", maxWidth: "560px", width: "100%" }, [visual]),
    ]),
  ]);

  const statRowI = (): ForgeNode => mk("Section", "Numbers", { ...SEC, padding: "40px", gap: "0px" }, [
    mk("Row", "Stats", { width: "100%", maxWidth: "1100px", gap: "20px" }, stats.slice(0, 4).map((s) => surf("Stat " + s.label, { flex: "1", gap: "4px", padding: "20px 24px" }, [h(s.value, { fontSize: "30px", fontWeight: "800", letterSpacing: "-0.02em" }, "Value"), lbl(s.label, { fontSize: "13px" }, "Label")]))),
  ]);

  const quotesI = (title: string): ForgeNode => mk("Section", "Quotes", { ...SEC, gap: "36px" }, [
    ttl(title, "36px", { textAlign: "center" }),
    mk("Grid", "Quote cards", { width: "100%", maxWidth: "1100px", gridColumns: "3", gap: "20px" }, quotes.slice(0, 3).map((q) => surf("Quote " + q.name, { gap: "14px", padding: "26px" }, [
      t("\u201C" + q.quote.replace(/[\u201C\u201D"]/g, "") + "\u201D", { fontSize: "15px", lineHeight: "1.6", color: "#d5d5dc" }, "Quote text"),
      mk("Stack", "Who", { gap: "1px" }, [t(q.name, { fontSize: "14px", fontWeight: "700", color: "#f2f2f4" }, "Name"), lbl(q.role, { fontSize: "12px" }, "Role")]),
    ]))),
  ]);

  const bandCtaI = (): ForgeNode => mk("Section", "CTA band", { ...SEC, padding: "72px 40px", gap: "18px", background: "linear-gradient(135deg, #2f2f45 0%, #101014 100%)", borderColor: "#26262e", borderTopWidth: "1px" }, [
    ttl(deck.bandTitle, "40px", { textAlign: "center" }),
    lbl(deck.bandSub, { fontSize: "17px", textAlign: "center" }, "Subtitle"),
    mk("Row", "Buttons", { gap: "12px", marginTop: "6px", justifyContent: "center" }, [go(btnP(deck.bandBtn), deck.bandTo)]),
  ]);

  const dishCard = (d: DeckItem, i: number): ForgeNode => surf("Dish " + d.title, { padding: "0px", gap: "0px", overflow: "hidden" }, [
    slot(d.title, "170px", img(i), "cover", "image", i),
    mk("Stack", "Details", { padding: "18px", gap: "5px" }, [
      mk("Row", "Name row", { justifyContent: "space-between", alignItems: "center", width: "100%" }, [h(d.title, { fontSize: "16px", fontWeight: "700" }, "Name"), t(d.price, { fontSize: "16px", fontWeight: "800", color: "#f3f3f5" }, "Price")]),
      lbl(d.body, { fontSize: "13.5px" }, "Description"),
    ]),
  ]);

  const dishGridI = (dishes: DeckItem[], off = 0): ForgeNode => mk("Grid", "Dishes", { width: "100%", maxWidth: "1100px", gridColumns: "3", gap: "20px" }, dishes.map((d, i) => dishCard(d, off + i)));

  const productCardI = (d: DeckItem, i: number): ForgeNode => surf("Product " + d.title, { padding: "0px", gap: "0px", overflow: "hidden" }, [
    slot(d.title, "190px", img(i), "contain", "image", i),
    mk("Stack", "Details", { padding: "18px", gap: "6px" }, [
      h(d.title, { fontSize: "17px", fontWeight: "700" }, "Name"),
      lbl(d.body, { fontSize: "13.5px" }, "Description"),
      mk("Row", "Buy row", { justifyContent: "space-between", alignItems: "center", marginTop: "8px", width: "100%" }, [t(d.price, { fontSize: "19px", fontWeight: "800", color: "#f2f2f4" }, "Price"), btnS("Add to cart")]),
    ]),
  ]);

  const hoursCardI = (title: string): ForgeNode => mk("Section", "Visit", { ...SEC, gap: "30px" }, [
    ttl(title, "36px", { textAlign: "center" }),
    mk("Row", "Visit cards", { gap: "20px", width: "100%", maxWidth: "980px", alignItems: "stretch" }, [
      surf("Hours", { flex: "1", gap: "10px", padding: "28px" }, [h("Hours", { fontSize: "18px", fontWeight: "700" }, "Title"), ...deck.hours.map(([d2, h2]) => mk("Row", "Hours " + d2, { justifyContent: "space-between", width: "100%" }, [t(d2, { fontSize: "14px", color: "#a8a8b2" }, "Day"), t(h2, { fontSize: "14px", fontWeight: "600", color: "#f2f2f4" }, "Time")]))]),
      surf("Find us", { flex: "1", gap: "10px", padding: "28px" }, [h("Find us", { fontSize: "18px", fontWeight: "700" }, "Title"), t(deck.addr, { fontSize: "14px", color: "#a8a8b2" }, "Address"), t(deck.phone, { fontSize: "14px", color: "#a8a8b2" }, "Phone"), mk("Box", "Btn pad", { marginTop: "8px" }, [go(btnP(deck.cta1), deck.cta1to)])]),
    ]),
  ]);

  const statementI = (): ForgeNode => mk("Section", "Statement", { ...SEC, padding: "88px 40px", gap: "24px" }, [
    eyebrow("Our story"),
    ttl(deck.statement, "34px", { maxWidth: "840px", textAlign: "center", lineHeight: "1.35" }),
  ]);

  const codeWindow = (): ForgeNode => mk("Stack", "Code window", { width: "100%", borderRadius: "14px", borderWidth: "1px", borderColor: "#26262e", background: "#0e0e12", overflow: "hidden", boxShadow: "0 30px 80px rgba(0,0,0,0.45)" }, [
    mk("Row", "Chrome", { gap: "6px", padding: "12px 14px", borderBottomWidth: "1px", borderColor: "#26262e" }, ["#f87171", "#fbbf24", "#34d399"].map((c, i) => mk("Box", "Dot " + i, { width: "10px", height: "10px", borderRadius: "50%", background: c }))),
    mk("Stack", "Code", { padding: "18px", gap: "8px" }, [
      t("$ npm install " + name.toLowerCase().replace(/\s+/g, "-"), { fontSize: "13.5px", fontFamily: "monospace", color: "#a8a8b2" }, "Line 1"),
      t("$ " + name.toLowerCase().replace(/\s+/g, "-") + " deploy", { fontSize: "13.5px", fontFamily: "monospace", color: "#a8a8b2" }, "Line 2"),
      t("\u2713 Preview ready in 4s", { fontSize: "13.5px", fontFamily: "monospace", color: "#f3f3f5" }, "Line 3"),
    ]),
  ]);

  const featuresI = (): ForgeNode => mk("Section", "Features", { ...SEC, gap: "36px" }, [
    eyebrow("Why developers pick us"), ttl("Built for the whole loop", "40px", { textAlign: "center" }),
    mk("Grid", "Feature cards", { width: "100%", maxWidth: "1100px", gridColumns: "3", gap: "20px" }, features.slice(0, 3).map((f) => surf("Feature " + f.title, { gap: "12px", padding: "26px" }, [tile(f.icon ?? "star", 38), h(f.title, { fontSize: "17px", fontWeight: "700" }, "Title"), lbl(f.body, { fontSize: "14px" }, "Body")]))),
  ]);

  const pricingI = (): ForgeNode[] => {
    const planCard = (pl: { name: string; price: string; per: string; features: string[]; popular?: boolean }) => surf("Plan " + pl.name, { flex: "1", gap: "14px", padding: "30px", borderRadius: "16px", ...(pl.popular ? { borderColor: "#47476a", borderWidth: "1px" } : {}) }, [
      h(pl.name, { fontSize: "19px", fontWeight: "700" }, "Name"),
      mk("Row", "Price row", { gap: "8px", alignItems: "baseline" }, [t(pl.price, { fontSize: "36px", fontWeight: "800", letterSpacing: "-0.03em", color: "#f2f2f4" }, "Price"), lbl(pl.per, { fontSize: "13px" }, "Per")]),
      mk("Stack", "Features", { gap: "8px" }, pl.features.map((f2) => mk("Row", "Feat", { gap: "8px", alignItems: "center" }, [mk("Icon", "Check", { width: "15px", height: "15px", color: "#f3f3f5" }, [], { name: "check" }), t(f2, { fontSize: "14px", color: "#c9c9d2" }, "Feature")]))),
      go(pl.popular ? btnP("Choose " + pl.name) : btnS("Choose " + pl.name), "signup"),
    ]);
    return [mk("Section", "Pricing", { ...SEC, gap: "36px" }, [
      eyebrow("Pricing"), ttl("Pay when it pays off", "40px", { textAlign: "center" }),
      mk("Row", "Plans", { gap: "20px", width: "100%", maxWidth: "1060px", alignItems: "stretch" }, deck.plans.map(planCard)),
    ])];
  };

  const docsI = (): ForgeNode[] => [
    mk("Section", "Docs intro", { ...SEC, padding: "72px 40px 40px", gap: "16px" }, [eyebrow("Documentation"), ttl("Up and running in three steps", "40px", { textAlign: "center" }), lbl("The shortest path from zero to a live preview.", { textAlign: "center" }, "Subtitle")]),
    mk("Section", "Steps", { ...SEC, padding: "20px 40px 60px", gap: "20px" }, [
      mk("Grid", "Step cards", { width: "100%", maxWidth: "1060px", gridColumns: "3", gap: "20px" }, deck.docsSteps.map((st, i) => surf("Step " + st.title, { gap: "10px", padding: "26px" }, [
        t(String(i + 1).padStart(2, "0"), { fontSize: "13px", fontWeight: "800", color: "#8a8a93" }, "Number"),
        h(st.title, { fontSize: "17px", fontWeight: "700" }, "Title"),
        lbl(st.body, { fontSize: "14px" }, "Body"),
        mk("Box", "Code chip", { padding: "10px 14px", borderRadius: "9px", background: "#0e0e12", borderWidth: "1px", borderColor: "#26262e" }, [t(st.code, { fontSize: "13px", fontFamily: "monospace", color: "#f3f3f5" }, "Code")]),
      ]))),
    ]),
  ];

  /* ---- views per industry ---- */
  const nav = navI(); const foot = footI();
  const views: ForgeNode[] = [];
  const mark = (ss: ForgeNode[], v: string) => ss.forEach((s) => { view(s, v); views.push(s); });

  if (ind === "restaurant") {
    mark([heroI(slot("Dining room", "400px", img(3), "cover", "image", 1))], "home");
    mark([mk("Section", "Menu highlights", { ...SEC, gap: "30px" }, [eyebrow("From the kitchen"), ttl("Signature plates", "38px", { textAlign: "center" }), dishGridI(items.slice(0, 3))])], "home");
    mark([mk("Section", "Gallery strip", { ...SEC, padding: "20px 40px 60px", gap: "20px" }, [mk("Grid", "Gallery", { width: "100%", maxWidth: "1180px", gridColumns: "4", gap: "16px" }, [0, 1, 2, 3].map((i) => slot("Gallery " + (i + 1), i % 2 ? "230px" : "280px", img(4 + i), "cover", "image", i)))])], "home");
    mark([quotesI("What guests say"), bandCtaI()], "home");
    const menuSecs: ForgeNode[] = [mk("Section", "Menu head", { ...SEC, padding: "72px 40px 30px", gap: "14px" }, [eyebrow("The menu"), ttl("This week at the pass", "40px", { textAlign: "center" }), lbl("Everything from the fire, the garden and the day boat.", { textAlign: "center" }, "Subtitle")])];
    deck.menuGroups.forEach(([g, ds], gi) => {
      const groupItems = p.items?.length ? items.slice(gi * 3, gi * 3 + 3).length ? items.slice(gi * 3, gi * 3 + 3) : ds : ds;
      menuSecs.push(mk("Section", "Menu " + g, { ...SEC, padding: "30px 40px", gap: "22px" }, [t(g.toUpperCase(), { fontSize: "12px", fontWeight: "800", letterSpacing: "0.14em", color: "#8a8a93", textAlign: "center" }, "Group"), dishGridI(groupItems, gi * 3)]));
    });
    menuSecs.push(bandCtaI());
    mark(menuSecs, "menu");
    mark([mk("Section", "Gallery", { ...SEC, gap: "30px" }, [ttl("From the kitchen", "40px", { textAlign: "center" }), mk("Grid", "Gallery grid", { width: "100%", maxWidth: "1100px", gridColumns: "3", gap: "16px" }, [0, 1, 2, 3, 4, 5].map((i) => slot("Photo " + (i + 1), i % 3 === 1 ? "260px" : "210px", img(2 + i), "cover", "image", i)))])], "gallery");
    mark([statementI(), statRowI(), quotesI("Guests on us")], "about");
    mark([hoursCardI("Visit us")], "contact");
  }

  if (ind === "store") {
    mark([heroI(slot("Hero product", "400px", img(0), "contain", "image", 0))], "home");
    mark([mk("Section", "Categories", { ...SEC, padding: "30px 40px", gap: "20px" }, [mk("Grid", "Category cards", { width: "100%", maxWidth: "1100px", gridColumns: "4", gap: "16px" }, ["New arrivals", "Essentials", "Accessories", "Sale"].map((c, i) => go(surf("Cat " + c, { padding: "0px", gap: "0px", overflow: "hidden" }, [slot(c, "120px", img(1 + i), "cover", "image", i), mk("Stack", "Cat label", { padding: "14px 16px" }, [t(c, { fontSize: "15px", fontWeight: "700", color: "#f2f2f4" }, "Label")])]), "shop")))])], "home");
    mark([mk("Section", "Featured", { ...SEC, gap: "30px" }, [eyebrow("New arrivals"), ttl("Made to be worn daily", "38px", { textAlign: "center" }), mk("Grid", "Products", { width: "100%", maxWidth: "1180px", gridColumns: "4", gap: "20px" }, items.slice(0, 4).map((d, i) => productCardI(d, i)))])], "home");
    mark([quotesI("Worn daily, reviewed honestly"), bandCtaI()], "home");
    const shopItems = p.items?.length ? items : [...deck.items, ...deck.items.map((d) => ({ ...d }))];
    mark([mk("Section", "Shop", { ...SEC, gap: "30px" }, [ttl("All products", "40px", { textAlign: "center" }), mk("Grid", "Product grid", { width: "100%", maxWidth: "1180px", gridColumns: "4", gap: "20px" }, shopItems.slice(0, 8).map((d, i) => productCardI(d, i)))])], "shop");
    mark([statementI(), statRowI(), quotesI("What customers say")], "about");
    mark([hoursCardI("Visit the store")], "contact");
  }

  if (ind === "devtool") {
    mark([heroI(codeWindow())], "home");
    mark([featuresI(), statRowI()], "home");
    mark([quotesI("Teams shipping on it"), bandCtaI()], "home");
    mark(pricingI(), "pricing");
    mark(docsI(), "docs");
  }

  const allViewIds = [...new Set(views.map((v) => String(v.props.view ?? "")))].filter(Boolean);
  const multi = allViewIds.join("|");
  nav.props = { ...nav.props, view: multi + "|signin" + (ind === "devtool" ? "|signup" : "") };
  foot.props = { ...foot.props, view: multi };

  const children: ForgeNode[] = [nav, ...views, authView("signin", name, "home")];
  if (ind === "devtool") children.push(authView("signup", name, "home"));
  children.push(foot);

  const page: ForgeNode = { id: "page_root", type: "Page", name, props: { view0: "home" }, style: { ...ELEMENTS.Page.defaults.style, display: "flex", flexDirection: "column", fontFamily: "Inter, system-ui, sans-serif" }, children };
  const map = palette(palName, accent);
  let out = recolor(page, map, mode, accent);
  out = applyDensity(applyRadius(applyFont(out, fontKind), radiusKind), densityKind);
  out.props = { ...out.props, kitMode: mode, kitPalette: palName, kitAccent: accent, kitFont: fontKind, kitRadius: radiusKind, kitLook: "", kitTone: "plain", kitIndustry: ind };
  out.style = { ...out.style, background: map["#0a0a0d"], color: map["#f2f2f4"] ?? "#f2f2f4" };
  return out;
}
