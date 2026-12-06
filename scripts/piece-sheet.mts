/**
 * Render the piece library to images: one example per kind, every variant of the core kinds, and
 * the same pieces re-themed into a light project. Uses the app's own static renderer, so what the
 * sheet shows is what the canvas draws. Fragments are placed in the page directly (no iframes), so
 * the narrow-viewport rules in the full-page renderer never fire: a piece is shown at canvas width.
 *
 * Run with: npx tsx scripts/piece-sheet.mts [outDir]
 */
import { mkdirSync, writeFileSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { PIECE_COUNT, configurePartsLoader, loadAllKinds } from "../src/lib/ast/pieces/index";
import { readFileSync } from "node:fs";
import { renderHtml } from "../src/lib/render-html";
import { adoptInto, type ForgeTheme } from "../src/lib/ast/theme";
import type { ForgeNode } from "../src/lib/ast/types";

const OUT = process.argv[2] ?? "/downloads/pieces";
const CHROME = process.env.CHROME ?? "/usr/bin/google-chrome";

configurePartsLoader(async (kindId) => JSON.parse(readFileSync(`public/parts/${kindId}.json`, "utf8")));
const PIECE_KINDS = await loadAllKinds();
const DARK: ForgeTheme = {
  canvas: "#0a0a0d", surface: "#101014", surfaceAlt: "#1b1b21", border: "#26262e",
  text: "#f2f2f4", muted: "#8a8a93", accent: "#f3f3f5", accentText: "#0a0a0c",
  font: "Inter, system-ui, sans-serif", radius: "10px",
};
const LIGHT: ForgeTheme = {
  canvas: "#fffcf8", surface: "#ffffff", surfaceAlt: "#f4efe6", border: "#e6ddcf",
  text: "#1f1f1e", muted: "#6b6459", accent: "#1f1f1e", accentText: "#fffcf8",
  font: "Inter, system-ui, sans-serif", radius: "10px",
};

/** The body of the app's own render, so a piece sits on the page at its authored width. */
const fragment = (node: ForgeNode, name: string) => {
  const html = renderHtml(node, name);
  return html.slice(html.indexOf("<body>") + 6, html.lastIndexOf("</body>"));
};

type Tile = { kind: string; name: string; node: ForgeNode; theme: ForgeTheme; note?: string };

const tileHtml = (tile: Tile) => `
  <figure class="tile">
    <figcaption><span class="kind">${tile.kind}</span><span class="name">${tile.name}</span>${tile.note ? `<span class="note">${tile.note}</span>` : ""}</figcaption>
    <div class="stage" style="background:${tile.theme.canvas}"><div class="piece">${fragment(tile.node, tile.name)}</div></div>
  </figure>`;

const page = (title: string, subtitle: string, body: string) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<style>
  :root { color-scheme: dark; }
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; padding: 28px; background: #06060a; color: #f2f2f4; font-family: Inter, system-ui, -apple-system, "Segoe UI", sans-serif; }
  header { margin-bottom: 20px; }
  h1 { font-size: 20px; font-weight: 650; margin: 0 0 4px; letter-spacing: -0.01em; }
  p.sub { margin: 0; font-size: 12px; color: #8a8a93; }
  .grid { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
  .tile { margin: 0; border: 1px solid #1f1f26; border-radius: 12px; overflow: hidden; background: #0d0d11; max-width: 100%; }
  figcaption { display: flex; align-items: baseline; gap: 8px; padding: 8px 11px; border-bottom: 1px solid #1f1f26; font-size: 11px; }
  .kind { color: #6b6b76; text-transform: uppercase; letter-spacing: 0.07em; font-size: 9px; }
  .name { color: #f2f2f4; font-weight: 600; }
  .note { color: #6b6b76; margin-left: auto; font-size: 9px; }
  .stage { padding: 16px; display: flex; justify-content: flex-start; align-items: flex-start; }
  .piece, .piece * { font-family: Inter, system-ui, sans-serif; }
  .piece p, .piece h1, .piece h2, .piece h3, .piece h4, .piece h5, .piece h6 { margin: 0; }
  .piece img { max-width: 100%; height: auto; }
</style></head><body>
<header><h1>${title}</h1><p class="sub">${subtitle}</p></header>
<div class="grid">${body}</div></body></html>`;

const shot = async (html: string, file: string, width: number) => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--font-render-hinting=none"] });
  try {
    const tab = await browser.newPage();
    await tab.setViewport({ width, height: 1200, deviceScaleFactor: 2 });
    await tab.setContent(html, { waitUntil: "networkidle0" });
    await new Promise((resolve) => setTimeout(resolve, 250));
    await tab.screenshot({ path: file as `${string}.png`, fullPage: true });
  } finally {
    await browser.close();
  }
};

const total = PIECE_COUNT;

const run = async () => {
  mkdirSync(OUT, { recursive: true });

  // 1 — one example per kind, in the order a person builds a screen.
  const onePerKind: Tile[] = PIECE_KINDS.map((kind) => {
    const variant = kind.variants[0];
    return { kind: kind.name, name: variant.name, node: variant.build(), theme: DARK, note: `${kind.variants.length} in this kind` };
  });
  const sheet1 = page("Every kind in the library", `${PIECE_KINDS.length} kinds · ${total} pieces · one example per kind, rendered by the app's own renderer`, onePerKind.map(tileHtml).join(""));
  writeFileSync(`${OUT}/sheet-1-kinds.html`, sheet1);
  await shot(sheet1, `${OUT}/sheet-1-kinds.png`, 1180);

  // 2 — siblings: every variant of the biggest kinds, side by side.
  const core = ["chat", "settings", "sidebar", "tables", "dashboards"];
  const coreTiles: Tile[] = PIECE_KINDS.filter((kind) => core.includes(kind.id)).flatMap((kind) =>
    kind.variants.map((variant) => ({ kind: kind.name, name: variant.name, node: variant.build(), theme: DARK })),
  );
  const sheet2 = page("Siblings, kind by kind", `${coreTiles.length} pieces across chat, settings, sidebars, tables and dashboards`, coreTiles.map(tileHtml).join(""));
  writeFileSync(`${OUT}/sheet-2-variants.html`, sheet2);
  await shot(sheet2, `${OUT}/sheet-2-variants.png`, 1400).catch((error) => console.warn("sheet 2 skipped:", String(error).slice(0, 120)));

  // 3 — palette adoption: the same piece in the dark project and in a cream one.
  const adoptKinds = ["chat", "settings", "sidebar", "pricing"];
  const adoptTiles: Tile[] = PIECE_KINDS.filter((kind) => adoptKinds.includes(kind.id)).flatMap((kind) => {
    const variant = kind.variants[Math.min(1, kind.variants.length - 1)];
    const built = variant.build();
    return [
      { kind: kind.name, name: variant.name, node: built, theme: DARK, note: "dark project" },
      { kind: kind.name, name: variant.name, node: adoptInto(built, DARK, LIGHT), theme: LIGHT, note: "cream project" },
    ];
  });
  const sheet3 = page("The same pieces in two projects", "Each pair: the piece as authored (dark) and the same piece after it adopts a cream project's palette", adoptTiles.map(tileHtml).join(""));
  writeFileSync(`${OUT}/sheet-3-adopt.html`, sheet3);
  await shot(sheet3, `${OUT}/sheet-3-adopt.png`, 1400).catch((error) => console.warn("sheet 3 skipped:", String(error).slice(0, 120)));

  console.log(`wrote sheets to ${OUT}`);
};

void run();
