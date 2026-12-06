import crypto from "node:crypto";
import { writeProject, type ApiProject } from "./server/store";
import type { ForgeNode } from "./ast/types";

/** Screens of a project, in tree order: every distinct props.view value, plus the start screen. */
export function screensOf(ast: ForgeNode): string[] {
  const out: string[] = [];
  const walk = (n: ForgeNode) => {
    for (const c of n.children) {
      const vs = (c.props.view ?? "").split("|").map((x) => x.trim()).filter(Boolean);
      for (const v of vs) if (!out.includes(v)) out.push(v);
      if (!vs.length) walk(c);
    }
  };
  walk(ast);
  const start = ast.props.view0;
  if (start && out.includes(start)) return [start, ...out.filter((v) => v !== start)];
  return out;
}

/** The read-only share token for a project, minted on first use for projects made before sharing existed. */
export function shareTokenFor(p: ApiProject): string {
  if (p.share) return p.share;
  // A share token is the only credential on /s/<id>: Math.random is predictable, crypto is not.
  const t = "sdx_sh" + crypto.randomBytes(16).toString("base64url");
  const w = writeProject(p.id, (q) => { q.share = t; });
  return w?.share ?? t;
}

/** The link an agent hands to the person who asked for the build: no key, no sign-in, renders the built site. */
export function shareUrl(originBase: string, p: ApiProject, screen?: string): string {
  const t = shareTokenFor(p);
  return `${originBase}/s/${p.id}?t=${t}${screen ? `&screen=${encodeURIComponent(screen)}` : ""}`;
}

/** Readable names for a project's screens, in tree order: the same names list_template_sections shows,
 *  never internal view ids like item-0. Repeated item screens are dropped: item-0 is the one a visitor reaches. */
export function screenLabels(ast: ForgeNode): { view: string; label: string }[] {
  // A generated site states its pages in the nav: each nav link carries the page id it opens and the
  // label a visitor reads. Section nodes carry a view too, but their names are section names ("Hero
  // split", "Page head"), which is not something to offer as a page. The nav wins whenever it has
  // links that resolve to real screens; older projects fall back to the tree below.
  const pages = navPages(ast);
  if (pages.length) return pages;
  const pretty = (name: string) => {
    const t = String(name || "").replace(/\s*screen$/i, "").trim();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Screen";
  };
  const seen = new Map<string, string>();
  const walk = (n: ForgeNode) => {
    for (const c of n.children) {
      const vs = String(c.props.view ?? "").split("|").map((x) => x.trim()).filter(Boolean);
      for (const v of vs) if (!seen.has(v)) seen.set(v, pretty(c.name || v));
      if (!vs.length) walk(c);
    }
  };
  walk(ast);
  const start = ast.props.view0;
  let list = [...seen.entries()].map(([view, label]) => ({ view, label }));
  if (start) list = [{ view: start, label: seen.get(start) ?? pretty(start) }, ...list.filter((x) => x.view !== start)];
  return list.filter((x) => !/^item-\d+$/.test(x.view));
}

/** The pages a site's nav links to, in nav order, labelled with the text on the link. */
function navPages(ast: ForgeNode): { view: string; label: string }[] {
  const screens = screensOf(ast);
  const found: { view: string; label: string }[] = [];
  const walk = (n: ForgeNode) => {
    for (const c of n.children) {
      if (/^links$/i.test(c.name)) {
        for (const l of c.children) {
          const view = String(l.props.go ?? "").split("|")[0].trim();
          if (!view || !screens.includes(view) || found.some((f) => f.view === view)) continue;
          found.push({ view, label: String(l.props.text ?? "").trim() || view });
        }
        continue;
      }
      walk(c);
    }
  };
  walk(ast);
  return found;
}

/** A small, unobtrusive preview bar so every screen of the built site is reachable from the link.
 *  It floats over the page on purpose, so the page itself keeps a little room at the bottom and a
 *  long list of screens folds into one control instead of a row of chips across the content. */
export function previewBar(id: string, token: string, items: { view: string; label: string }[], active: string, pageBg = "#ffffff"): string {
  if (items.length < 2) return "";
  const chip = (it: { view: string; label: string }) => {
    const on = it.view === active;
    return `<a href="/s/${id}?t=${token}&screen=${encodeURIComponent(it.view)}" style="display:inline-flex;align-items:center;height:26px;padding:0 10px;border-radius:999px;white-space:nowrap;font:500 11.5px/1 Inter,system-ui,sans-serif;text-decoration:none;${on ? "background:#f2f2f4;color:#18181a" : "color:#b9b9c3"}">${it.label.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c] as string))}</a>`;
  };
  const shell = "border-radius:999px;background:#141417;border:1px solid #2b2b30;box-shadow:0 8px 30px rgba(0,0,0,0.45);z-index:2147483647";
  const room = `<style>html,body{background:${pageBg}}body{padding-bottom:52px}</style>`;
  if (items.length <= 5) {
    return `${room}<div style="position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:flex;gap:4px;max-width:calc(100% - 20px);overflow-x:auto;padding:5px;${shell}">${items.map(chip).join("")}</div>`;
  }
  const current = items.find((i) => i.view === active) ?? items[0];
  return `${room}<details style="position:fixed;right:14px;bottom:14px;z-index:2147483647;font:500 11.5px/1 Inter,system-ui,sans-serif"><summary style="display:flex;align-items:center;gap:6px;height:32px;padding:0 12px;cursor:pointer;list-style:none;border-radius:999px;background:#141417;border:1px solid #2b2b30;box-shadow:0 8px 30px rgba(0,0,0,0.45);color:#e6e6ec">Screens<span style="color:#8e8e9a">${current.label} · ${items.length}</span><span style="color:#8e8e9a">▴</span></summary><div style="position:absolute;right:0;bottom:40px;display:flex;flex-wrap:wrap;gap:4px;max-width:min(520px,86vw);padding:8px;border-radius:14px;background:#141417;border:1px solid #2b2b30;box-shadow:0 18px 50px rgba(0,0,0,0.65)">${items.map(chip).join("")}</div></details>`;
}
