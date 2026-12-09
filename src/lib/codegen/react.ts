import type { ForgeNode, ForgeProject } from "../ast/types";
import { ELEMENTS } from "../ast/registry";
import { ICON_MAP } from "../ast/icons";
import { styleToClasses } from "../ast/style";
import { MASCOT_DANCES_JSON, MASCOT_MOTION_SOURCE, MASCOT_SOURCE } from "./mascotSource";
import { BACKEND_FILES, BACKEND_README, nextConfig } from "./backend";
import { INTEGRATION_FILES, INTEGRATIONS_README } from "./integrations";
import { safeImageSrc, sanitizeProject } from "../ast/validate";
import { collectFonts, fontFaceCss, googleFontsHref, hasLocalFont, onGoogleFonts } from "../fonts";

export type GeneratedFile = {
  path: string;
  language: "tsx" | "ts" | "jsx" | "js" | "json" | "css" | "md" | "mjs" | "html";
  content: string;
};


/** Set while generating a project that uses toggles, tabs, conditions or chat. */
let INTERACTIVE = false;
const hasInteraction = (n: ForgeNode): boolean => n.type === "Input" || !!(n.props.searchKey || n.props.toggle || n.props.set || n.props.cartAdd || n.props.cartClear || n.props.cartCount || n.props.cartTotal || n.props.cartList || n.props.showIf || n.props.chat || n.props.feed || n.props.sendFeed) || n.children.some(hasInteraction);

const textBlob = (n: ForgeNode): string => [n.props.text ?? "", n.props.placeholder ?? "", ...n.children.map(textBlob)].join(" ").toLowerCase();

const RT_SOURCE = `"use client";
import { createContext, useContext, useState, useCallback, useRef, type ReactNode } from "react";

type Msg = { bot: boolean; text: string };
type Rt = {
  ok: (cond: string) => boolean;
  match: (key: string, blob: string) => boolean;
  act: (toggle?: string, set?: string) => void;
  draft: (feed: string) => string;
  setDraft: (feed: string, v: string) => void;
  send: (feed: string) => void;
  feed: (feed: string) => Msg[];
  cartAdd: (spec: string) => void;
  cartBump: (name: string, d: number) => void;
  cartClear: () => void;
  cartCount: () => number;
  cartTotal: () => string;
  cartLines: () => [string, Line][];
};
type Line = { q: number; p: number; pre: string; suf: string; img: string; has: boolean };
function parsePrice(s: string) {
  const m = s.match(/^([^\\d-]*)(\\d[\\d,]*\\.?\\d*)(.*)$/);
  if (!m) return { p: 0, pre: "", suf: "" };
  return { p: parseFloat(m[2].replace(/,/g, "")) || 0, pre: m[1], suf: m[3] };
}
export const money = (n: number, pre: string, suf: string) => pre + n.toFixed(2) + suf;
const Ctx = createContext<Rt | null>(null);

const INIT: Record<string, string> = __INIT__;
const REPLIES = [
  "Got it.",
  "Noted, thanks.",
];

/** Client-side state for toggles, tabs, conditions and chat. Data is simulated and lives in memory only. */
export function RtProvider({ children }: { children: ReactNode }) {
  const [flags, setFlags] = useState<Record<string, string>>(INIT);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [feeds, setFeeds] = useState<Record<string, Msg[]>>({});
  const [cart, setCart] = useState<Record<string, Line>>({});
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const ok = useCallback((cond: string) => cond.split("&").every((c) => {
    const neg = c.startsWith("!");
    const [key, val] = (neg ? c.slice(1) : c).split("=");
    const cur = key === "cart" ? (Object.keys(cart).length > 0 ? "1" : flags.cart ?? "") : flags[key] ?? "";
    const good = val === undefined ? cur !== "" : cur === val;
    return neg ? !good : good;
  }), [flags, cart]);
  const act = useCallback((toggle?: string, set?: string) => {
    setFlags((f) => {
      const next = { ...f };
      if (toggle) next[toggle] = f[toggle] ? "" : "1";
      if (set) set.split(";").forEach((pair) => { const [k, v] = pair.split("="); if (k) next[k] = v ?? "1"; });
      return next;
    });
  }, []);
  const send = useCallback((feed: string) => {
    const text = (draftsRef.current[feed] ?? "").trim();
    if (!text) return;
    setFeeds((f) => ({ ...f, [feed]: [...(f[feed] ?? []), { bot: false, text }] }));
    setDrafts((d) => ({ ...d, [feed]: "" }));
    window.setTimeout(() => setFeeds((f) => ({ ...f, [feed]: [...(f[feed] ?? []), { bot: true, text: REPLIES[text.length % REPLIES.length] }] })), 650);
  }, []);
  const value: Rt = {
    ok, act, send,
    match: (key, blob) => { const q = (drafts[key] ?? "").trim().toLowerCase(); return !q || blob.includes(q); },
    draft: (feed) => drafts[feed] ?? "",
    setDraft: (feed, v) => setDrafts((d) => ({ ...d, [feed]: v })),
    feed: (feed) => feeds[feed] ?? [],
    cartAdd: (spec) => setCart((c) => { const [name, price, img = ""] = spec.split("|"); const pr = parsePrice(price ?? ""); return { ...c, [name]: { q: (c[name]?.q ?? 0) + 1, p: pr.p, pre: pr.pre, suf: pr.suf, img, has: !!(price && price.trim()) } }; }),
    cartBump: (name, d) => setCart((c) => { const cur = c[name]; if (!cur) return c; const q = cur.q + d; const next = { ...c }; if (q <= 0) delete next[name]; else next[name] = { ...cur, q }; return next; }),
    cartClear: () => setCart({}),
    cartCount: () => Object.values(cart).reduce((a, l) => a + l.q, 0),
    cartTotal: () => { const ls = Object.values(cart); return money(ls.reduce((a, l) => a + l.p * l.q, 0), ls[0]?.pre ?? "", ls[0]?.suf ?? ""); },
    cartLines: () => Object.entries(cart),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRt(): Rt {
  const v = useContext(Ctx);
  if (!v) throw new Error("useRt must be used inside RtProvider");
  return v;
}
`;

const SAFE_TEXT = /^[\w\s.,'’\-+%$#/:!?()&|]*$/;

function textExpr(value: string): string {
  if (!value) return "";
  if (SAFE_TEXT.test(value)) return value;
  return `{${JSON.stringify(value)}}`;
}

const SAFE_CLASS_CHARS = /[^a-zA-Z0-9_\-\[\]:./%#(),!&+*=@~ ]/g;

/** Class strings are built from user-editable style values, so they are stripped
 *  down to characters that cannot break out of the JSX attribute. */
function safeClass(value: string): string {
  return value.replace(SAFE_CLASS_CHARS, "").replace(/\s+/g, " ").trim();
}

function attrValue(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function pascal(name: string, fallback: string): string {
  const cleaned = name
    .replace(/[^a-zA-Z0-9\s_-]/g, " ")
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join("");
  return cleaned || fallback;
}

function attrs(node: ForgeNode): string {
  const parts: string[] = [`data-forge-id="${attrValue(node.id)}"`];
  const cls = styleToClasses(node.style);
  const safe = safeClass(cls);
  if (safe) parts.push(`className="${safe}"`);
  if (node.type === "Button") {
    const buttonType = node.props.codeButtonType ?? "button";
    if (["button", "submit", "reset"].includes(buttonType)) parts.push(`type="${buttonType}"`);
  }
  if (node.type === "Input") {
    const placeholder = node.props.placeholder ?? "";
    parts.push(`placeholder="${attrValue(placeholder)}"`);
    parts.push(`aria-label="${attrValue(placeholder) || "input"}"`);
  }
  if (node.type === "Image") {
    const alt = attrValue(node.props.alt ?? "Image");
    const src = safeImageSrc(node.props.src ?? "");
    if (src) {
      parts.push(`src="${attrValue(src)}"`);
      if (node.props.codeAltPresent !== "false") parts.push(`alt="${alt}"`);
      const referrerPolicy = node.props.codeReferrerPolicy;
      if (referrerPolicy === undefined) parts.push(`referrerPolicy="no-referrer"`);
      else if (referrerPolicy && ["no-referrer", "no-referrer-when-downgrade", "same-origin", "origin", "strict-origin", "strict-origin-when-cross-origin", "origin-when-cross-origin", "unsafe-url"].includes(referrerPolicy)) {
        parts.push(`referrerPolicy="${referrerPolicy}"`);
      } else if (referrerPolicy !== "") parts.push(`referrerPolicy="no-referrer"`);
      const loading = node.props.codeLoading;
      if (loading === undefined) parts.push(`loading="lazy"`);
      else if (loading && ["lazy", "eager"].includes(loading)) parts.push(`loading="${loading}"`);
      else if (loading !== "") parts.push(`loading="lazy"`);
    } else {
      parts.push(`role="img"`);
      parts.push(`aria-label="${alt}"`);
    }
  }
  if (INTERACTIVE) {
    const p = node.props;
    const hide: string[] = [];
    if (p.showIf) hide.push(`!rt.ok(${JSON.stringify(p.showIf)})`);
    if (p.searchKey) hide.push(`!rt.match(${JSON.stringify(p.searchKey)}, ${JSON.stringify(textBlob(node))})`);
    if (hide.length) parts.push(`hidden={${hide.join(" || ")}}`);
    if (node.type === "Input") {
      const key = JSON.stringify(p.chat || p.search || p.bind || node.id);
      parts.push(`value={rt.draft(${key})}`);
      parts.push(`onChange={(e) => rt.setDraft(${key}, e.target.value)}`);
      if (p.chat) parts.push(`onKeyDown={(e) => { if (e.key === "Enter") rt.send(${key}); }}`);
    } else if (p.toggle || p.set || p.sendFeed || p.cartAdd || p.cartClear) {
      const calls: string[] = [];
      if (p.toggle || p.set) calls.push(`rt.act(${p.toggle ? JSON.stringify(p.toggle) : "undefined"}, ${p.set ? JSON.stringify(p.set) : "undefined"})`);
      if (p.cartAdd) calls.push(`rt.cartAdd(${JSON.stringify(p.cartAdd)})`);
      if (p.cartClear) calls.push("rt.cartClear()");
      if (p.sendFeed) calls.push(`rt.send(${JSON.stringify(p.sendFeed)})`);
      parts.push(`onClick={() => { ${calls.join("; ")}; }}`);
      parts.push(`style={{ cursor: "pointer" }}`);
    }
  }
  return parts.join(" ");
}

function tagFor(node: ForgeNode): string {
  if (node.type === "Heading") return /^h[1-6]$/.test(node.props.level ?? "") ? node.props.level : "h2";
  if (node.type === "Image" && node.props.src) return "img";
  return ELEMENTS[node.type]?.tag ?? "div";
}

function isVoid(node: ForgeNode): boolean {
  const tag = tagFor(node);
  return tag === "input" || tag === "img" || node.type === "Divider" || (ELEMENTS[node.type]?.selfClosing ?? false);
}

/** Multi-screen export state: the route being generated, and whether a Link was used. */
let ROUTE: { view: string; views: string[]; links: boolean } | null = null;

function shownOnRoute(node: ForgeNode, view: string): boolean {
  const p = node.props;
  if (p.view && p.view.split("|").indexOf(view) < 0) return false;
  if (p.showIf && !INTERACTIVE) {
    // Static export has no flags: a condition holds only when it is a negation of an unset flag.
    return p.showIf.split("&").every((c) => {
      const neg = c.startsWith("!");
      const [, val] = (neg ? c.slice(1) : c).split("=");
      const ok = val === undefined ? false : val === "";
      return neg ? !ok : ok;
    });
  }
  return true;
}

function emit(node: ForgeNode, indent: number): string {
  if (!ROUTE) return emitCore(node, indent);
  if (!shownOnRoute(node, ROUTE.view)) return "";
  const out = emitCore(node, indent);
  const go = node.props.go;
  if (go && /^[a-z0-9-]+$/.test(go) && ROUTE.views.includes(go) && out) {
    ROUTE.links = true;
    const pad = "  ".repeat(indent);
    return `${pad}<Link href="${go === ROUTE.views[0] ? "/" : "/" + go}" className="contents">\n${out.split("\n").map((l) => "  " + l).join("\n")}\n${pad}</Link>`;
  }
  return out;
}

function emitCore(node: ForgeNode, indent: number): string {
  const pad = "  ".repeat(indent);
  const tag = tagFor(node);
  const a = attrs(node);
  const attrStr = a ? ` ${a}` : "";
  const text = node.props.text ?? "";

  if (node.type === "Character") {
    const mp: Record<string, string> = {};
    for (const [k, v] of Object.entries(node.props)) if (k !== "topTex" && k !== "bottomTex" && typeof v === "string" && v) mp[k] = v;
    return `${pad}<div${attrStr} role="img" aria-label=${JSON.stringify(node.name)}><Mascot props={${JSON.stringify(mp)}} /></div>`;
  }

  if (node.type === "Icon") {
    const icon = ICON_MAP[node.props.name] ?? ICON_MAP.star;
    return `${pad}<svg${attrStr} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">${icon.inner}</svg>`;
  }

  if (isVoid(node)) {
    return `${pad}<${tag}${attrStr} />`;
  }

  if (INTERACTIVE && node.props.cartList) {
    const ink = JSON.stringify(node.props.cartInk || "#111"), line = JSON.stringify("1px solid " + (node.props.cartLine || "#ddd")), acc = JSON.stringify(node.props.cartAccent || "#111");
    return `${pad}<${tag}${attrStr}>\n${pad}  {rt.cartLines().map(([name, l]) => (\n${pad}    <div key={name} style={{ display: "flex", alignItems: "center", gap: 14, padding: 14, borderRadius: 12, border: ${line}, color: ${ink} }}>\n${pad}      {l.img ? <img src={l.img} alt="" referrerPolicy="no-referrer" loading="lazy" style={{ width: 52, height: 52, borderRadius: 8, objectFit: "cover" }} /> : null}\n${pad}      <div style={{ flex: 1, fontWeight: 700, fontSize: 15 }}>{name}</div>\n${pad}      <button type="button" aria-label="Less" onClick={() => rt.cartBump(name, -1)} style={{ width: 26, height: 26, borderRadius: 13, border: ${line}, background: "transparent", color: ${ink}, cursor: "pointer" }}>-</button>\n${pad}      <span style={{ minWidth: 18, textAlign: "center" }}>{l.q}</span>\n${pad}      <button type="button" aria-label="More" onClick={() => rt.cartBump(name, 1)} style={{ width: 26, height: 26, borderRadius: 13, border: ${line}, background: "transparent", color: ${ink}, cursor: "pointer" }}>+</button>\n${pad}      <div style={{ minWidth: 70, textAlign: "right", fontWeight: 700, color: ${acc} }}>{l.has ? money(l.p * l.q, l.pre, l.suf) : null}</div>\n${pad}    </div>\n${pad}  ))}\n${pad}</${tag}>`;
  }
  if (INTERACTIVE && (node.props.cartCount || node.props.cartTotal)) {
    return `${pad}<${tag}${attrStr}>{${node.props.cartCount ? "rt.cartCount()" : "rt.cartLines().length ? rt.cartTotal() : \"0.00\""}}</${tag}>`;
  }
  if (node.type === "Text" || node.type === "Heading" || node.type === "Button" || node.type === "Badge") {
    if (!node.children.length) {
      return `${pad}<${tag}${attrStr}>${textExpr(text)}</${tag}>`;
    }
    const inner = node.children.map((child) => emit(child, indent + 1)).filter(Boolean).join("\n");
    return `${pad}<${tag}${attrStr}>\n${inner}\n${pad}  ${textExpr(text)}\n${pad}</${tag}>`;
  }

  if (!node.children.length && !(INTERACTIVE && node.props.feed)) {
    return `${pad}<${tag}${attrStr} />`;
  }

  let inner = node.children.map((child) => emit(child, indent + 1)).filter(Boolean).join("\n");
  if (INTERACTIVE && node.props.feed) {
    const rawBg = node.props.bubbleBg && /^#[0-9a-fA-F]{6}$/.test(node.props.bubbleBg) ? node.props.bubbleBg : "#2b2b2b";
    const lum = (parseInt(rawBg.slice(1, 3), 16) * 299 + parseInt(rawBg.slice(3, 5), 16) * 587 + parseInt(rawBg.slice(5, 7), 16) * 114) / 1000;
    const userFg = JSON.stringify(node.props.bubbleFg && /^#[0-9a-fA-F]{3,8}$/.test(node.props.bubbleFg) ? node.props.bubbleFg : lum > 150 ? "#111" : "#fff");
    const bg = JSON.stringify(node.props.bubbleBg && /^#[0-9a-fA-F]{3,8}$/.test(node.props.bubbleBg) ? node.props.bubbleBg : "#2b2b2b");
    inner += `\n${pad}  {rt.feed(${JSON.stringify(node.props.feed)}).map((m, i) => (\n${pad}    <div key={i} style={{ alignSelf: m.bot ? "flex-start" : "flex-end", maxWidth: "70%", padding: "10px 16px", borderRadius: 18, background: m.bot ? "#1b1b20" : ${bg}, color: m.bot ? "#fff" : ${userFg}, fontSize: 15, lineHeight: 1.45, margin: "6px 0", whiteSpace: "pre-wrap" }}>{m.text}</div>\n${pad}  ))}`;
  }
  if (!inner) return `${pad}<${tag}${attrStr} />`;
  return `${pad}<${tag}${attrStr}>\n${inner}\n${pad}</${tag}>`;
}

function collectColors(root: ForgeNode, set = new Set<string>()): Set<string> {
  for (const key of ["background", "color", "borderColor"]) {
    const value = root.style[key];
    if (value && value.startsWith("#")) set.add(value.toUpperCase());
  }
  root.children.forEach((child) => collectColors(child, set));
  return set;
}

function collectSizes(root: ForgeNode, set = new Set<string>()): Set<string> {
  for (const key of ["fontSize", "borderRadius"]) {
    const value = root.style[key];
    if (value) set.add(value);
  }
  root.children.forEach((child) => collectSizes(child, set));
  return set;
}

export function sectionComponents(project: ForgeProject): { name: string; node: ForgeNode }[] {
  const used = new Set<string>();
  return project.ast.children.map((child, index) => {
    let name = pascal(child.name, `Section${index + 1}`);
    if (used.has(name)) name = `${name}${index + 1}`;
    used.add(name);
    return { name, node: child };
  });
}

export function projectRouteFiles(project: ForgeProject): { view: string; path: string }[] {
  const viewSet = new Set<string>();
  (function walk(node: ForgeNode) {
    if (node.props.view) node.props.view.split("|").forEach((view) => /^[a-z0-9-]+$/.test(view) && viewSet.add(view));
    node.children.forEach(walk);
  })(project.ast);
  if (viewSet.size < 2) return [];
  const first = project.ast.props.view0 && viewSet.has(project.ast.props.view0) ? project.ast.props.view0 : Array.from(viewSet)[0]!;
  return [first, ...Array.from(viewSet).filter((view) => view !== first)].map((view, index) => ({
    view,
    path: index === 0 ? "app/page.tsx" : `app/${view}/page.tsx`,
  }));
}

const MASCOT_WRAPPER = `"use client";
import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import type Mascot3D from "./Mascot3D";

const Inner = dynamic(() => import("./Mascot3D"), { ssr: false });

/** 3D character. Drag to rotate. Props are the same ones SDEX Studio shows in the Character panel. */
export default function Mascot(props: ComponentProps<typeof Mascot3D> extends { props: infer P } ? { props: P } : never) {
  return <Inner props={props.props} />;
}
`;

function generateProjectFilesBase(input: ForgeProject): GeneratedFile[] {
  const files = generateCore(input);
  if (!files.some((f) => f.language === "tsx" && f.content.includes("<Mascot props="))) return files;
  const out = files.map((f) => f.language === "tsx" && f.content.includes("<Mascot props=") && !f.content.includes("components/Mascot\"")
    ? { ...f, content: `import Mascot from "@/components/Mascot";\n${f.content}` } : f);
  out.push({ path: "components/Mascot3D.tsx", language: "tsx", content: MASCOT_SOURCE });
  out.push({ path: "components/Mascot.tsx", language: "tsx", content: MASCOT_WRAPPER });
  out.push({ path: "components/motion.ts", language: "ts", content: MASCOT_MOTION_SOURCE });
  out.push({ path: "public/dances/index.json", language: "json", content: `${MASCOT_DANCES_JSON}\n` });
  return out.map((f) => {
    if (f.path !== "package.json") return f;
    const pj = JSON.parse(f.content);
    pj.dependencies = { ...pj.dependencies, three: "^0.187.0", "@react-three/fiber": "^9.8.2", "@react-three/drei": "^10.7.9" };
    pj.devDependencies = { ...pj.devDependencies, "@types/three": "^0.187.0" };
    return { ...f, content: JSON.stringify(pj, null, 2) + "\n" };
  });
}

function generateCore(input: ForgeProject): GeneratedFile[] {
  const project = sanitizeProject(input);
  const sections = sectionComponents(project);
  // Stored trees predate the style-value hardening, so strip anything that could break out of the class attribute.
  const safeClass = (s: string) => s.replace(/["`\\$<>{}]/g, "");
  const pageClass = safeClass(styleToClasses(project.ast.style));
  const files: GeneratedFile[] = [];
  INTERACTIVE = hasInteraction(project.ast);
  const routes = projectRouteFiles(project);
  const multi = routes.length > 0;
  const views = routes.map((route) => route.view);

  if (multi) {
    for (const route of routes) {
      const v = route.view;
      ROUTE = { view: v, views, links: false };
      const body = project.ast.children.map((c) => emit(c, 3)).filter(Boolean).join("\n");
      const usesLink = ROUTE.links;
      ROUTE = null;
      files.push({
        path: route.path,
        language: "tsx",
        content: [
          INTERACTIVE ? '"use client";\nimport { useRt, money } from "@/lib/rt";' : "",
          usesLink ? 'import Link from "next/link";\n' : "",
          "export default function Page() {",
          INTERACTIVE ? "  const rt = useRt();" : "",
          "  return (",
          `    <main className="${pageClass ? `${pageClass} ` : ""}min-h-screen">`,
          body,
          "    </main>",
          "  );",
          "}",
          "",
        ].join("\n"),
      });
    }
  }
  if (!multi) files.push({
    path: "app/page.tsx",
    language: "tsx",
    content: [
      sections.map((s) => `import ${s.name} from "@/components/${s.name}";`).join("\n"),
      "",
      "export default function Page() {",
      "  return (",
      `    <main className="${pageClass ? `${pageClass} ` : ""}min-h-screen">`,
      ...sections.map((s) => `      <${s.name} />`),
      "    </main>",
      "  );",
      "}",
      "",
    ].join("\n"),
  });

  for (const section of multi ? [] : sections) {
    files.push({
      path: `components/${section.name}.tsx`,
      language: "tsx",
      content: [
        INTERACTIVE ? '"use client";\nimport { useRt, money } from "@/lib/rt";\n' : "",
        "export default function " + section.name + "() {",
        INTERACTIVE ? "  const rt = useRt();" : "",
        "  return (",
        emit(section.node, 2),
        "  );",
        "}",
        "",
      ].join("\n"),
    });
  }

  if (INTERACTIVE) files.push({ path: "lib/rt.tsx", language: "tsx", content: RT_SOURCE.replace("__INIT__", JSON.stringify(Object.fromEntries((project.ast.props.init ?? "").split(";").filter(Boolean).map((kv) => { const [k, v] = kv.split("="); return [k, v ?? "1"]; })))) });
  const colors = Array.from(collectColors(project.ast));
  const sizes = Array.from(collectSizes(project.ast));
  files.push({
    path: "lib/tokens.ts",
    language: "ts",
    content: [
      "// Design tokens extracted from the SDEX Studio AST on export.",
      "export const tokens = {",
      `  colors: [${colors.map((c) => JSON.stringify(c)).join(", ")}],`,
      `  sizes: [${sizes.map((s) => JSON.stringify(s)).join(", ")}],`,
      `  sections: [${sections.map((s) => JSON.stringify(s.name)).join(", ")}],`,
      "} as const;",
      "",
      "export type Tokens = typeof tokens;",
      "",
    ].join("\n"),
  });

  const exportFonts = collectFonts(project.ast);
  const localFontCss = exportFonts.map(fontFaceCss).filter(Boolean).join("\n");
  const remoteFonts = exportFonts.filter((f) => !hasLocalFont(f) && onGoogleFonts(f));
  files.push({
    path: "app/layout.tsx",
    language: "tsx",
    content: [
      'import type { Metadata } from "next";',
      'import type { ReactNode } from "react";',
      'import "./globals.css";',
      INTERACTIVE ? 'import { RtProvider } from "@/lib/rt";' : "",
      "",
      "export const metadata: Metadata = {",
      `  title: ${JSON.stringify(project.name)},`,
      '  description: "Exported from SDEX Studio",',
      "};",
      "",
      "export default function RootLayout({ children }: { children: ReactNode }) {",
      "  return (",
      '    <html lang="en">',
      ...remoteFonts.map((f) => `      <link rel="stylesheet" href=${JSON.stringify(googleFontsHref(f))} />`),
      INTERACTIVE ? '      <body className="antialiased"><RtProvider>{children}</RtProvider></body>' : '      <body className="antialiased">{children}</body>',
      "    </html>",
      "  );",
      "}",
      "",
    ].join("\n"),
  });

  files.push({
    path: "app/globals.css",
    language: "css",
    content: ['@import "tailwindcss";', "", localFontCss, "", "html,", "body {", "  margin: 0;", "  padding: 0;", "}", ""].join("\n"),
  });

  files.push({
    path: "tsconfig.json",
    language: "json",
    content: JSON.stringify(
      {
        compilerOptions: {
          target: "ES2020",
          lib: ["dom", "dom.iterable", "esnext"],
          allowJs: true,
          skipLibCheck: true,
          strict: true,
          noEmit: true,
          esModuleInterop: true,
          module: "esnext",
          moduleResolution: "bundler",
          resolveJsonModule: true,
          isolatedModules: true,
          jsx: "preserve",
          incremental: true,
          plugins: [{ name: "next" }],
          paths: { "@/*": ["./*"] },
        },
        include: ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
        exclude: ["node_modules"],
      },
      null,
      2,
    ) + "\n",
  });

  files.push({
    path: "postcss.config.mjs",
    language: "mjs",
    content: [
      "const config = {",
      '  plugins: { "@tailwindcss/postcss": {} },',
      "};",
      "",
      "export default config;",
      "",
    ].join("\n"),
  });

  files.push({
    path: "package.json",
    language: "json",
    content: JSON.stringify(
      {
        name: (project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "sdex-app").slice(0, 60),
        version: "0.1.0",
        private: true,
        scripts: { dev: "next dev", build: "next build", start: "next start" },
        dependencies: { next: "16.4.6", react: "19.2.0", "react-dom": "19.2.0" },
        devDependencies: {
          "@tailwindcss/postcss": "4.1.0",
          "@types/node": "22.10.0",
          "@types/react": "19.0.0",
          "tailwindcss": "4.1.0",
          typescript: "5.9.3",
        },
      },
      null,
      2,
    ) + "\n",
  });

  files.push({
    path: "README.md",
    language: "md",
    content: [
      `# ${project.name.replace(/[\r\n]+/g, " ")}`,
      "",
      "Generated by SDEX Studio from a structured UI AST.",
      "",
      "## Run it",
      "",
      "```bash",
      "npm install",
      "npm run dev",
      "```",
      "",
      "## Structure",
      "",
      "- `app/page.tsx` renders the site (multi-page sites add one `app/<view>/page.tsx` per view).",
      "- `components/*.tsx` one component per top-level section on single-page sites.",
      "- `lib/tokens.ts` colors and sizes found in the design.",
      "",
      "Everything is plain React + TypeScript + Tailwind CSS, no runtime dependency on SDEX Studio.",
      "",
    ].join("\n"),
  });

  return files;
}

/** The export ships the local backend only when the site actually saves chats (chat/feed/sendFeed); static and cart sites get a lean static export with the same security headers. */
const usesChat = (n: ForgeNode): boolean => !!(n.props.chat || n.props.feed || n.props.sendFeed) || n.children.some(usesChat);
export function generateProjectFiles(input: ForgeProject): GeneratedFile[] {
  const base = generateProjectFilesBase(input).filter((f) => !BACKEND_FILES.some((b) => b.path === f.path));
  const withBackend = usesChat(input.ast);
  const out = base.map((f) => {
    if (f.path === "package.json") {
      const j = JSON.parse(f.content);
      if (withBackend) j.scripts = { ...j.scripts, app: "node scripts/run.mjs", "app:prod": "next build && node scripts/run.mjs prod" };
      j.engines = { node: ">=22.13" };
      return { ...f, content: JSON.stringify(j, null, 2) + "\n" };
    }
    if (f.path === "README.md") return { ...f, content: f.content.replace(/\n+$/, "\n") + (withBackend ? BACKEND_README : "") + INTEGRATIONS_README };
    return f;
  });
  const extras: GeneratedFile[] = withBackend ? BACKEND_FILES : [{ path: "next.config.mjs", language: "mjs" as const, content: nextConfig(false) }];
  return [...out, ...extras, ...INTEGRATION_FILES, { path: ".gitignore", language: "md", content: "node_modules\n.next\ndata\n.env.local\n" }];
}
