import fs from "node:fs";
import { renderHtml } from "../src/lib/render-html";
import { buildTessera } from "./tessera";

const VARS = `
:root{--bg:#07080b;--panel:#0b0d12;--card:#0f1218;--ink:#f5f6f8;--ink-2:#a2a9b8;--ink-3:#6b7385;--line:rgba(255,255,255,0.09);--accent:#8b5cf6;--accent-2:#22d3ee;--accent-ink:#0b0716}
html[data-theme="light"]{--bg:#fbfbfc;--panel:#ffffff;--card:#ffffff;--ink:#0b0d12;--ink-2:#545b69;--ink-3:#8b93a1;--line:rgba(11,13,18,0.10);--accent:#6d4aff;--accent-2:#0e9aa7;--accent-ink:#ffffff}
html,body{background:var(--bg)}
`;
const views = ["landing", "pricing", "docs", "changelog", "login", "signup", "notfound"];
const ast = buildTessera();
fs.writeFileSync("/tmp/tessera-ast.json", JSON.stringify({ name: "Tessera", ast }));
for (const theme of ["dark", "light"]) {
  for (const v of views) {
    let html = renderHtml(ast, "Tessera", v);
    html = html.replace("</head>", `<style>${VARS}</style></head>`).replace("<html>", `<html data-theme="${theme}">`);
    fs.writeFileSync(`/tmp/prev-${v}-${theme}.html`, html);
  }
}
console.log("previews written:", views.length * 2);
