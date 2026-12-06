import { firstColor } from "@/lib/ast/contrast";
import { ELEMENTS } from "@/lib/ast/registry";
import { ICON_MAP } from "@/lib/ast/icons";
import { styleToCss } from "@/lib/ast/style";
import { safeImageSrc } from "@/lib/ast/validate";
import { responsiveHooks, staticResponsiveCss } from "@/lib/ast/responsive";
import type { ForgeNode } from "@/lib/ast/types";
import { collectFonts, fontFaceCss, googleFontsHref, onGoogleFonts } from "@/lib/fonts";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const kebab = (k: string) => k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase());
const css = (style: Record<string, unknown>) => Object.entries(Object.keys(style).some((k) => /^border(Top|Right|Bottom|Left)?Width$/.test(k)) ? { borderWidth: "0px", ...style } : style).filter(([, v]) => v !== undefined && v !== "").map(([k, v]) => `${kebab(k)}:${String(v).replace(/["<>]/g, "")}`).join(";");

/** A no-JS mobile menu: <details> opens with the same links the desktop nav shows, so a phone keeps navigation. */
function burger(node: ForgeNode, linkFor?: (view: string) => string): string {
  if (!linkFor) return "";
  const links: { text: string; to: string }[] = [];
  const findLinks = (n: ForgeNode) => {
    if (/^links$/i.test(n.name)) { for (const c of n.children) if (c.props.go) links.push({ text: c.props.text ?? c.name, to: c.props.go }); return; }
    n.children.forEach(findLinks);
  };
  findLinks(node);
  if (!links.length) return "";
  const items = links.map((l) => `<a href="${esc(linkFor(l.to))}" style="display:block;padding:11px 4px;border-bottom:1px solid rgba(255,255,255,0.07);color:inherit;text-decoration:none;font-size:15px">${esc(l.text)}</a>`).join("");
  return `<details class="forge-burger" style="margin-left:auto;order:9"><summary aria-label="Menu" style="list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:10px;border:1px solid currentColor;opacity:.75"><span style="display:block;width:16px;height:2px;background:currentColor;box-shadow:0 5px 0 currentColor,0 -5px 0 currentColor"></span></summary><div style="position:absolute;left:12px;right:12px;top:64px;z-index:50;padding:6px 16px;border-radius:14px;background:#141418;border:1px solid rgba(255,255,255,0.1);box-shadow:0 18px 50px rgba(0,0,0,.5)">${items}</div></details>`;
}

function one(node: ForgeNode, linkFor?: (view: string) => string): string {
  const html = /nav|header/i.test(node.name) ? oneInner(node, linkFor).replace(/<\/(div|nav|header)>$/, (m) => burger(node, linkFor) + m) : oneInner(node, linkFor);
  // In a shareable render every node that navigates becomes a real link, so the built site is walkable.
  const go = (node.props.go ?? "").split("|")[0].trim();
  return linkFor && go ? `<a href="${esc(linkFor(go))}" style="text-decoration:none;color:inherit;display:contents">${html}</a>` : html;
}

function oneInner(node: ForgeNode, linkFor?: (view: string) => string): string {
  const def = ELEMENTS[node.type];
  const style = css(styleToCss(node.style) as Record<string, unknown>);
  // Structural hooks so the shared stylesheet can make navigation and display type behave on a phone.
  const named = /nav|header/i.test(node.name) ? ' data-forge-nav="1"' : /^links$/i.test(node.name) ? ' data-forge-links="1"' : /^cta|actions|buttons$/i.test(node.name) ? ' data-forge-actions="1"' : "";
  // Phone reflow hooks: rows that should stack and grids that should become one column.
  const reflow = Object.entries(responsiveHooks(node)).map(([k, v]) => ` ${k}="${esc(v)}"`).join("");
  const hook = named + reflow;
  const st = (style ? ` style="${esc(style)}"` : "") + hook;
  const text = esc(node.props.text ?? "");
  const kids = node.children.map((c) => one(c, linkFor)).join("");
  switch (node.type) {
    case "Heading": { const l = /^h[1-6]$/.test(node.props.level ?? "") ? node.props.level : "h2"; return `<${l}${st}>${text}</${l}>`; }
    case "Text": return `<p${st}>${text}</p>`;
    case "Button": return `<button type="button"${st}>${text}</button>`;
    case "Badge": return `<span${st}>${text}</span>`;
    case "Input": return `<input readonly placeholder="${esc(node.props.placeholder ?? "")}"${st}/>`;
    case "Image": {
      const src = safeImageSrc(node.props.src ?? "");
      return src ? `<img src="${esc(src)}" alt="${esc(node.props.alt ?? "")}" referrerpolicy="no-referrer"${st}/>` : `<div role="img" aria-label="${esc(node.props.alt ?? "")}"${st}></div>`;
    }
    case "Icon": { const ic = ICON_MAP[node.props.name] ?? ICON_MAP.star; return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"${st}>${ic.inner}</svg>`; }
    case "Character": return `<div role="img" aria-label="${esc(node.name)}"${st}></div>`;
    case "Divider": return `<div${st}></div>`;
    default: return `<${def?.tag ?? "div"}${st}>${kids}</${def?.tag ?? "div"}>`;
  }
}

/** A complete static HTML page of a project tree, for screenshots and previews by agents. No scripts. */
export function screensOf(root: ForgeNode): string[] {
  const out: string[] = [];
  const walk = (n: ForgeNode) => { for (const c of n.children) { const vs = (c.props.view ?? "").split("|").map((x) => x.trim()).filter(Boolean); for (const v of vs) if (!out.includes(v)) out.push(v); if (!vs.length) walk(c); } };
  walk(root);
  return out;
}

/** Pick one screen of a multi-screen project: nodes without a view stay, nodes whose view matches stay. */
export function onlyScreen(root: ForgeNode, screen?: string): ForgeNode {
  const all = screensOf(root);
  if (!all.length) return root;
  const want = screen && all.includes(screen) ? screen : root.props.view0 && all.includes(root.props.view0) ? root.props.view0 : all[0];
  const keep = (n: ForgeNode): ForgeNode => ({ ...n, children: n.children.filter((c) => !c.props.view || c.props.view.split("|").map((x) => x.trim()).includes(want)).map(keep) });
  return keep(root);
}

export function renderHtml(rootIn: ForgeNode, title = "Preview", screen?: string, linkFor?: (view: string) => string): string {
  const root = onlyScreen(rootIn, screen);
  const fonts = collectFonts(root);
  const faces = fonts.map((f) => fontFaceCss(f)).filter(Boolean).join("\n");
  const links = fonts.filter((f) => !fontFaceCss(f) && onGoogleFonts(f)).map((f) => `<link rel="stylesheet" href="${esc(googleFontsHref(f))}">`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>${links}<style>${faces}*,*::before,*::after{box-sizing:border-box}html,body{margin:0}body{font-family:Inter,system-ui,sans-serif;background:${firstColor(root.style.background ?? root.style.backgroundColor) ?? "#ffffff"};min-height:100vh}h1,h2,h3,h4,h5,h6,p{margin:0}button,input{font:inherit}button{border:0;background:none;color:inherit}
/* Responsive rules a real site needs; they key off structure, not brand, so any composed page gets them. */
img{max-width:100%;height:auto}
.forge-burger{display:none}
.forge-burger summary::-webkit-details-marker{display:none}
[data-forge-nav]{position:relative}
@media (max-width:900px){
  [data-forge-nav]{flex-wrap:nowrap!important;gap:8px!important;padding-left:16px!important;padding-right:16px!important;height:auto!important;min-height:60px;padding-top:10px;padding-bottom:10px}
  [data-forge-nav]>div:first-child{flex:1 1 auto;min-width:0}
  [data-forge-nav]>div:first-child p{overflow:hidden;text-overflow:ellipsis}
  [data-forge-nav]>div:first-child p,[data-forge-nav] p:first-child{white-space:nowrap}
  [data-forge-links]{display:none!important}
  .forge-burger{display:block!important;order:0!important;margin-left:0!important;flex:none}
  [data-forge-actions]{flex:none!important}
  [data-forge-nav] [data-forge-actions]{margin-left:auto!important;gap:8px!important}
  h1{font-size:clamp(30px,8.4vw,52px)!important;line-height:1.06!important;letter-spacing:-0.02em!important}
  h2{font-size:clamp(24px,6vw,36px)!important;line-height:1.12!important}
  h3{font-size:clamp(19px,4.6vw,26px)!important}
  body{overflow-x:hidden}
  body *{max-width:100%!important}
  [data-forge-nav] *{max-width:none!important}
}
@media (max-width:560px){ h1{font-size:clamp(26px,9vw,40px)!important} }
${staticResponsiveCss()}</style></head><body>${one(root, linkFor)}</body></html>`;
}
