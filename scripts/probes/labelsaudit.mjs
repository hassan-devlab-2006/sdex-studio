/**
 * Which controls in the editor a person has to guess at: no readable name and no tooltip.
 * Read-only. Groups the findings by the part of the editor they sit in.
 *
 * Usage: node labelsaudit.mjs [base-url]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const base = process.argv[2] || "http://localhost:3100";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, base))) {
  console.log("NOEDITOR");
  await b.close();
  process.exit(1);
}
await sl(2500);

const audit = () =>
  p.evaluate(() => {
    const regionOf = (el) => {
      if (el.closest('aside[aria-label="Properties"]')) return "properties";
      if (el.closest("footer")) return "bottom bar";
      if (el.closest('[data-testid="library-wrap"]')) return "build panel";
      if (el.closest('[data-testid="layer-tree"]') || el.closest('[data-testid="tree"]')) return "layer tree";
      if (el.closest('[data-testid="agent-chat"]')) return "chat pane";
      const r = el.getBoundingClientRect();
      if (r.top < 44) return "top toolbar";
      if (r.left < 40) return "left rail";
      return "canvas";
    };
    const nameOf = (el) => {
      const aria = el.getAttribute("aria-label");
      if (aria && aria.trim()) return { name: aria.trim(), how: "aria-label" };
      const labelled = el.getAttribute("aria-labelledby");
      if (labelled) {
        const t = document.getElementById(labelled)?.textContent?.trim();
        if (t) return { name: t, how: "aria-labelledby" };
      }
      const text = (el.innerText || el.textContent || "").trim();
      if (text) return { name: text.slice(0, 40), how: "text" };
      const img = el.querySelector("img[alt]");
      if (img?.getAttribute("alt")?.trim()) return { name: img.getAttribute("alt").trim(), how: "img alt" };
      const svgTitle = el.querySelector("svg title")?.textContent?.trim();
      if (svgTitle) return { name: svgTitle, how: "svg title" };
      const titleAttr = (el.getAttribute("title") || "").trim();
      if (titleAttr) return { name: titleAttr, how: "title only" };
      return null;
    };
    const items = [...document.querySelectorAll("button, [role='button'], a[href], input, select, textarea, [role='tab'], [role='menuitem']")];
    const out = { total: 0, unnamed: [], untitled: [] };
    for (const el of items) {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (!el.checkVisibility || !el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) continue;
      if (el.closest("[aria-hidden='true'], [inert]")) continue;
      out.total++;
      const n = nameOf(el);
      const title = (el.getAttribute("title") || "").trim();
      const tip = el.closest("[data-tooltip]")?.getAttribute("data-tooltip") ?? "";
      const entry = {
        region: regionOf(el),
        tag: el.tagName.toLowerCase(),
        tid: el.getAttribute("data-testid") || undefined,
        cls: (el.className || "").toString().slice(0, 70),
        name: n?.name,
        how: n?.how,
        title: title || undefined,
        tip: tip || undefined,
      };
      if (!n) out.unnamed.push(entry);
      else if (!title && !tip && n.how !== "text") out.untitled.push(entry);
    }
    const byRegion = (list) => {
      const m = {};
      for (const x of list) m[x.region] = (m[x.region] || 0) + 1;
      return m;
    };
    return { total: out.total, unnamed: out.unnamed, untitled: out.untitled, unnamedByRegion: byRegion(out.unnamed), untitledByRegion: byRegion(out.untitled) };
  });

const empty = await audit();
// Now with a block selected, so the properties panel and the selection bar are at full depth.
const heading = await p.evaluate(() => {
  const el = [...document.querySelectorAll("[data-forge-id]")].find((e) => {
    const x = e.getBoundingClientRect();
    return e.getAttribute("data-forge-type") === "Heading" && x.width > 120 && x.top > 80 && x.bottom < window.innerHeight - 120;
  });
  if (!el) return null;
  const x = el.getBoundingClientRect();
  return { x: x.left + Math.min(40, x.width / 2), y: x.top + x.height / 2 };
});
if (heading) {
  await p.mouse.click(heading.x, heading.y);
  await sl(600);
}
const selected = await audit();
console.log(JSON.stringify({ empty, selected }, null, 1));
await b.close();
