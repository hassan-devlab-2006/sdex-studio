#!/usr/bin/env node
/**
 * Pack-time gate for the Microsoft Store build.
 *
 * Two jobs: fail the build if third-party brand material is still inside the artifact, and print
 * an asset manifest by category so the size of what ships is never a surprise.
 *
 *   node scripts/store-gate.mjs <dir> [--json] [--allow-empty]
 *
 * Exit code 1 means do not pack.
 */
import { readdirSync, statSync, readFileSync, existsSync } from "node:fs";
import { join, extname } from "node:path";

const argv = process.argv.slice(2);
const target = argv.find((a) => !a.startsWith("--")) ?? ".";
const jsonOut = argv.includes("--json");

const here = new URL(".", import.meta.url);
const deny = JSON.parse(readFileSync(new URL("./store-denylist.json", here), "utf8"));

const CATS = [
  ["script", new Set([".js", ".mjs", ".cjs", ".ts", ".tsx"])],
  ["style", new Set([".css"])],
  ["markup", new Set([".html", ".htm"])],
  ["data", new Set([".json", ".map", ".wasm"])],
  ["image", new Set([".svg", ".png", ".jpg", ".jpeg", ".webp", ".avif", ".gif", ".ico", ".bmp"])],
  ["font", new Set([".woff2", ".woff", ".ttf", ".otf"])],
];
const TEXT = new Set([".js", ".mjs", ".cjs", ".json", ".map", ".html", ".css", ".svg", ".ts", ".tsx", ".txt", ".md"]);

const catOf = (ext) => (CATS.find(([, set]) => set.has(ext)) ?? ["other"])[0];
const SKIP = new Set(["node_modules", ".git", ".next", ".vercel", "release", "release-store"]);

const manifest = new Map();
const violations = [];
let files = 0;

// Infrastructure and code-sample hosts are not brand assets.
const ALLOW = new Set([
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "www.w3.org",
  "w3.org",
  "schema.org",
  "developer.mozilla.org",
  "mozilla.org",
  "react.dev",
  "nextjs.org",
  "vercel.com",
  "nodejs.org",
  "npmjs.com",
  "github.com",
  "stripe.com",
  "api.stripe.com",
  "js.stripe.com",
]);
const hosts = deny.hosts.map((h) => h.toLowerCase()).filter((h) => !ALLOW.has(h));
const names = deny.names.map((n) => n.toLowerCase());
const characterIds = deny.characters.map((c) => c.toLowerCase());
const assetDirs = ["/brandimg/", "/brandlogos/", "/brandfonts/", "/mascots/", "/characters/"];

function checkText(path, text) {
  const lower = text.toLowerCase();
  for (const h of hosts) {
    if (lower.includes(h)) violations.push({ path, why: `third-party host: ${h}` });
  }
  for (const c of characterIds) {
    if (lower.includes(`"${c}"`) || lower.includes(`/characters/${c}`)) {
      violations.push({ path, why: `third-party character: ${c}` });
    }
  }
  // A brand name only counts where it names a template or one of its assets, not as any quoted word.
  for (const n of names) {
    if (lower.includes(`/brandimg/${n}/`) || lower.includes(`/brandlogos/${n}`)) {
      violations.push({ path, why: `brand asset path: ${n}` });
      continue;
    }
    if (lower.includes(`"id": "${n}"`) || lower.includes(`"id":"${n}"`)) {
      violations.push({ path, why: `brand template id: ${n}` });
    }
  }
}

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP.has(entry.name)) continue;
      walk(full);
      continue;
    }
    if (!entry.isFile()) continue;
    files += 1;
    const ext = extname(entry.name).toLowerCase();
    const size = statSync(full).size;
    const cat = catOf(ext);
    const row = manifest.get(cat) ?? { files: 0, bytes: 0 };
    row.files += 1;
    row.bytes += size;
    manifest.set(cat, row);

    for (const d of assetDirs) {
      if (full.includes(d)) violations.push({ path: full, why: `third-party asset folder: ${d}` });
    }
    // Secrets and the local project store must never ride along in a package.
    if (/^\.env($|\.)/.test(entry.name) && entry.name !== ".env.example") violations.push({ path: full, why: "environment file" });
    if (full.includes("/.forge-data/")) violations.push({ path: full, why: "local project store" });
    if (entry.name === "store-denylist.json") continue; // the denylist names every host by design
    if (entry.name === "store-tree.mjs") continue; // the pruner names what it removes by design
    if (entry.name === "package-lock.json") continue; // npm metadata carries funding and homepage links
    if (TEXT.has(ext) && size < 24 * 1024 * 1024) {
      checkText(full, readFileSync(full, "utf8"));
    }
  }
}

if (!existsSync(target)) {
  console.error(`store-gate: ${target} does not exist`);
  process.exit(2);
}
walk(target);

const rows = [...manifest.entries()].sort((a, b) => b[1].bytes - a[1].bytes);
const totalBytes = rows.reduce((sum, [, r]) => sum + r.bytes, 0);
const mb = (n) => (n / (1024 * 1024)).toFixed(1);

if (jsonOut) {
  console.log(JSON.stringify({ target, files, totalMB: mb(totalBytes), manifest: Object.fromEntries(rows), violations }, null, 2));
} else {
  console.log(`store-gate: ${target}`);
  console.log(`  files ${files}, total ${mb(totalBytes)} MB`);
  for (const [cat, r] of rows) console.log(`  ${cat.padEnd(7)} ${String(r.files).padStart(6)} files  ${mb(r.bytes).padStart(8)} MB`);
  if (violations.length === 0) {
    console.log("  no third-party brand material found");
  } else {
    console.log(`\nSTORE GATE FAIL: ${violations.length} violation(s)`);
    for (const v of violations.slice(0, 60)) console.log(`  - ${v.path}: ${v.why}`);
    if (violations.length > 60) console.log(`  ... and ${violations.length - 60} more`);
  }
}
process.exit(violations.length === 0 ? 0 : 1);
