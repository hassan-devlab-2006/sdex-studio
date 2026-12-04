import fs from "node:fs";
import path from "node:path";
const OUT = "/tmp/tessera-app";
fs.rmSync(OUT, { recursive: true, force: true });
const d = JSON.parse(fs.readFileSync("/tmp/tessera-export.json", "utf8"));
for (const f of d.files) {
  const p = path.join(OUT, f.path);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, f.content);
}
const VARS = `:root{--bg:#07080b;--panel:#0b0d12;--card:#0f1218;--ink:#f5f6f8;--ink-2:#a2a9b8;--ink-3:#6b7385;--line:rgba(255,255,255,0.09);--accent:#8b5cf6;--accent-2:#22d3ee;--accent-ink:#0b0716}
html[data-theme="light"]{--bg:#fbfbfc;--panel:#ffffff;--card:#ffffff;--ink:#0b0d12;--ink-2:#545b69;--ink-3:#8b93a1;--line:rgba(11,13,18,0.10);--accent:#6d4aff;--accent-2:#0e9aa7;--accent-ink:#ffffff}
html,body{background:var(--bg);color:var(--ink)}
`;
const css = fs.readFileSync(path.join(OUT, "app/globals.css"), "utf8");
fs.writeFileSync(path.join(OUT, "app/globals.css"), VARS + css);

fs.mkdirSync(path.join(OUT, "components"), { recursive: true });
fs.writeFileSync(
  path.join(OUT, "components/ThemeToggle.tsx"),
  `"use client";
import { useEffect, useState } from "react";
export default function ThemeToggle() {
  const [light, setLight] = useState(false);
  useEffect(() => {
    setLight(document.documentElement.dataset.theme === "light");
  }, []);
  const flip = () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("tessera-theme", next); } catch (e) {}
    setLight(next === "light");
  };
  return (
    <button onClick={flip} aria-label="Toggle light and dark theme" title="Toggle theme"
      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 34, height: 34, borderRadius: 10, border: "1px solid var(--line)", background: "transparent", color: "var(--ink-2)", cursor: "pointer" }}>
      <span style={{ fontSize: 14, lineHeight: 1 }}>{light ? "\u2600" : "\u263E"}</span>
    </button>
  );
}
`);
// theme toggle lives in the topbar, next to Sign in
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const fp = path.join(dir, e.name);
  return e.isDirectory() ? walk(fp) : [fp];
});
for (const fp of walk(path.join(OUT, "app"))) {
  if (!fp.endsWith("page.tsx")) continue;
  let src = fs.readFileSync(fp, "utf8");
  if (!src.includes('ml-[auto]">')) continue;
  src = src.replace('ml-[auto]">', 'ml-[auto]"><ThemeToggle />');
  if (!src.includes('import ThemeToggle')) src = src.replace('import Link from "next/link";', 'import Link from "next/link";\nimport ThemeToggle from "@/components/ThemeToggle";');
  fs.writeFileSync(fp, src);
}

const layoutPath = path.join(OUT, "app/layout.tsx");
let layout = fs.readFileSync(layoutPath, "utf8");
layout = layout.replace('import "./globals.css";', 'import "./globals.css";\nimport ThemeToggle from "@/components/ThemeToggle";');
layout = layout.replace(
  "{children}",
  `<script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('tessera-theme')==='light')document.documentElement.dataset.theme='light'}catch(e){}" }} />{children}`
);
fs.writeFileSync(layoutPath, layout);
console.log("assembled", d.files.length, "files");
console.log(layout);
