import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { convertImportedProject } from "../src/lib/import/canvasProject";
import { findNode, flatten } from "../src/lib/ast/ops";
import { readImportedAsset } from "../src/lib/server/importProject";

const html = convertImportedProject("Local HTML", [{
  path: "index.html",
  text: `<!doctype html><html><head><style>body{background:#f8fafc;color:#172033}.hero{padding:32px;background:#ffffff;border-radius:16px}.title{font-size:42px;color:#2563eb}@media(max-width:600px){.title{font-size:8px}}</style></head><body><main class="hero"><h1 class="title">A real page</h1><p>Imported as editable content.</p><a href="/plans">See plans</a><picture><source srcset="/images/hero.webp"><img src="/images/hero.png" alt="Hero artwork"></picture></main></body></html>`,
}], { session: "c_test", dir: "/tmp/project", availableFiles: ["index.html", "public/images/hero.png"] });

assert.equal(html.ok, true);
if (!html.ok) throw new Error(html.message);
assert.equal(html.ast.type, "Page");
assert.equal(html.ast.style.background, "#f8fafc");
const htmlNodes = flatten(html.ast).map(({ node }) => node);
const heading = htmlNodes.find((item) => item.type === "Heading");
assert.equal(heading?.props.text, "A real page");
assert.equal(heading?.style.fontSize, "42px");
assert.equal(heading?.style.color, "#2563eb");
assert.ok(htmlNodes.some((item) => item.type === "Button" && item.props.text === "See plans"));
const image = htmlNodes.find((item) => item.type === "Image");
assert.equal(image?.props.alt, "Hero artwork");
assert.match(image?.props.src ?? "", /^\/api\/v1\/import\?asset=1&/);
assert.ok(html.nodes >= 6);

const react = convertImportedProject("Local React", [
  { path: "public/index.html", text: `<html><body><div id="root"></div></body></html>` },
  {
    path: "src/app/page.tsx",
    text: `import Header from "./Header"; export default function Page(){ return <main className="mx-auto max-w-4xl p-8"><Header/><h1 className="text-4xl font-bold text-slate-900">Hello canvas</h1><p>{"This static expression stays editable."}</p><button className="rounded-lg bg-[#2563eb] px-4 py-3 text-white">Start</button></main> }`,
  },
  {
    path: "src/app/Header.tsx",
    text: `export default function Header(){ return <header className="flex items-center justify-between"><span>Local brand</span><nav><a href="/">Home</a></nav></header> }`,
  },
  { path: "src/app/globals.css", text: `body{background:#f1f5f9;font-family:Arial,sans-serif}.hero{padding:20px}` },
], { session: "c_test", dir: "/tmp/react-project", availableFiles: ["src/app/page.tsx", "src/app/Header.tsx", "src/app/globals.css"] });

assert.equal(react.ok, true);
if (!react.ok) throw new Error(react.message);
const reactNodes = flatten(react.ast).map(({ node }) => node);
assert.ok(reactNodes.some((item) => item.type === "Text" && item.props.text === "Local brand"), "a simple imported React component is expanded");
assert.ok(reactNodes.some((item) => item.type === "Heading" && item.props.text === "Hello canvas" && item.style.fontSize === "36px"));
assert.ok(reactNodes.some((item) => item.type === "Button" && item.props.text === "Start" && item.style.background === "#2563eb"));
assert.equal(react.ast.style.background, "#f1f5f9");
assert.equal(react.entryPath, "src/app/page.tsx", "a React page is preferred over a script-only HTML shell");
assert.equal(findNode(react.ast, react.ast.children[0]!.id)?.type, "Section");
assert.ok(react.nodes >= 7);

const dynamicOnly = convertImportedProject("Dynamic React", [{
  path: "src/App.tsx",
  text: `export default function App(){ return <main>{items.map((item) => <div key={item.id}>{item.name}</div>)}</main> }`,
}], { session: "c_test", dir: "/tmp/dynamic-project", availableFiles: ["src/App.tsx"] });
assert.equal(dynamicOnly.ok, false, "an unsupported dynamic-only page reports a conversion failure instead of creating an empty canvas");

const assetRoot = await mkdtemp(path.join(os.tmpdir(), "sdex-canvas-assets-"));
try {
  await mkdir(path.join(assetRoot, "public", "images"), { recursive: true });
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
  await writeFile(path.join(assetRoot, "public", "images", "hero.png"), png);
  await writeFile(path.join(assetRoot, "public", "images", "fake.png"), "not an image");
  const asset = await readImportedAsset(assetRoot, "public/images/hero.png", "c_test");
  assert.equal(asset?.mime, "image/png");
  assert.deepEqual(asset?.data, png);
  assert.equal(await readImportedAsset(assetRoot, "public/images/fake.png", "c_test"), null);
  assert.equal(await readImportedAsset(assetRoot, "../outside.png", "c_test"), null);
} finally {
  await rm(assetRoot, { recursive: true, force: true });
}

console.log("4 canvas-import cases passed");
