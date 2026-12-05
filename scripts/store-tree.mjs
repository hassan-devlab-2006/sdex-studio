#!/usr/bin/env node
/**
 * Builds a pruned copy of the tree for the Microsoft Store build.
 *
 * The working tree and the web deployment are never touched: everything happens in a copy.
 *
 *   node scripts/store-tree.mjs [repo] [target] [--force]
 *
 * What it does
 *   1. copies the repo without .git, node_modules, .next, release
 *   2. removes src/brands, src/factory and the third-party public asset folders
 *   3. drops in the Store catalog and the Store loader, and empties the brand font manifest
 *   4. deletes every template module the app can no longer reach, so the brand encoders are not
 *      sitting in the tree at all
 *   5. reports anything the app still imports that no longer exists
 */
import { cpSync, rmSync, existsSync, readFileSync, writeFileSync, readdirSync, statSync, copyFileSync } from "node:fs";
import { join, resolve, basename, extname, dirname } from "node:path";

const argv = process.argv.slice(2);
const force = argv.includes("--force");
const paths = argv.filter((a) => !a.startsWith("--"));
const repo = resolve(paths[0] ?? ".");
const target = resolve(paths[1] ?? "/tmp/sdex-store");

const SKIP = new Set([".git", "node_modules", ".next", ".vercel", "release", "release-store", "build", "dist", "bin", ".forge-data"]);

if (existsSync(target)) {
  if (!force) {
    console.error(`store-tree: ${target} exists, pass --force to replace it`);
    process.exit(2);
  }
  rmSync(target, { recursive: true, force: true });
}

cpSync(repo, target, {
  recursive: true,
  filter: (src) => !SKIP.has(basename(src)),
});

const drop = [
  "src/brands",
  "brands",
  "src/factory",
  "public/brandimg",
  "public/brandlogos",
  "public/brandfonts",
  "public/mascots",
  "public/characters",
];
const removed = [];
for (const rel of drop) {
  const p = join(target, rel);
  if (existsSync(p)) {
    rmSync(p, { recursive: true, force: true });
    removed.push(rel);
  }
}

// Dev tooling for the brand library has no place in the Store tree: loose probe scripts at the
// root, and every script except the three the Store build itself uses.
const KEEP_SCRIPTS = new Set(["store-tree.mjs", "store-gate.mjs", "store-denylist.json"]);
// Loose probe scripts at the root are dev tools. The config files the build itself reads stay.
const KEEP_ROOT = new Set(["next.config.ts", "next-env.d.ts", "tailwind.config.ts", "postcss.config.mjs", "postcss.config.js", "biome.json"]);
for (const entry of readdirSync(target, { withFileTypes: true })) {
  if (entry.isFile() && /\.(mjs|py|ts|tsx)$/.test(entry.name) && !KEEP_ROOT.has(entry.name)) {
    rmSync(join(target, entry.name), { force: true });
    removed.push(entry.name);
  }
}
for (const entry of readdirSync(join(target, "scripts"), { withFileTypes: true })) {
  if (!KEEP_SCRIPTS.has(entry.name)) {
    rmSync(join(target, "scripts", entry.name), { recursive: true, force: true });
    removed.push(`scripts/${entry.name}`);
  }
}

copyFileSync(join(target, "src/store/characters.ts"), join(target, "src/lib/ast/characters.ts"));
copyFileSync(join(target, "src/store/catalog-meta.gen.ts"), join(target, "src/lib/ast/templates/catalog-meta.gen.ts"));
copyFileSync(join(target, "src/store/loaders.ts"), join(target, "src/lib/ast/templates/loaders.ts"));

// src/store is a build input, not source: its files now live in src/lib/ast.
rmSync(join(target, "src/store"), { recursive: true, force: true });
removed.push("src/store");

// Scripts that pointed at brand generators or the web config do not apply inside the Store tree.
const pkgPath = join(target, "package.json");
const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
pkg.scripts = {
  dev: "next dev -p 3100",
  build: "next build",
  start: "next start -p 3100",
  lint: "tsc --noEmit",
  "electron:dev": "electron electron/main.cjs",
  "electron:pack": "electron-builder --win --config electron-builder.store.yml",
  "store:gate": "node scripts/store-gate.mjs .",
};
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
writeFileSync(
  join(target, "src/lib/brandfonts.gen.ts"),
  `// Store build: no brand webfonts ship. The only bundled face is the template's open-licence font.
export const BRAND_FONT_FILES: Record<string, { url: string; weight: string; style: string }[]> = {
 "instrument sans": [{ url: "/original/lumenly/instrument-sans-var.woff2", weight: "400 700", style: "normal" }],
};
`,
);

// Copy that names other companies' products, characters or designs. Each entry must be found, so
// a reworded line upstream cannot quietly leave the old sentence in the Store build.
const COPY_FIXES = [
  {
    // Count-accurate for the Store build: one template ships, and the copy says so.
    file: "src/lib/agentDocs.ts",
    from: "The library holds about 250 real brand sites in every industry.",
    to: "The library holds original templates. This build ships one: Lumenly, a weekly-review SaaS page.",
  },
  {
    file: "src/lib/agentDocs.ts",
    from: "it replaces the whole project with one brand's design",
    to: "it replaces the whole project with one template's design",
  },
  {
    file: "src/lib/agentDocs.ts",
    from: "Ids: dots-yellow dots-blue dots-pink dots-green dots-cream clawd clawd-pink grok codex-blue codex-seedy codex-bsod jolly, and still-only plush-puff",
    to: "Ids: plush-puff",
  },
  {
    file: "src/lib/agentDocs.ts",
    from: "Credits: Dots styles are inspired by OpenAI Dots (design belongs to OpenAI). Clawd styles by Anthropic (Claude). Codex pets by OpenAI Codex. Jolly by Meta Muse. Plush set is an SDEX Studio original. Keep the credit in the alt text.",
    to: "Credits: every template and character in this build is SDEX Studio original work. Keep the credit in the alt text.",
  },
  {
    file: "src/components/editor/HomeScreen.tsx",
    from: "start from any real-product template in Templates.",
    to: "start from any original template in Templates.",
  },
  {
    file: "src/lib/agentDocs.ts",
    from: "{\"type\":\"Image\",\"name\":\"Dots Blue\",\"props\":{\"src\":\"/characters/dots-blue.svg\",\"alt\":\"Dots Blue character\"},\"style\":{\"width\":\"200px\",\"height\":\"200px\",\"background\":\"transparent\",\"borderWidth\":\"0px\"}}",
    to: "{\"type\":\"Image\",\"name\":\"Product shot\",\"props\":{\"src\":\"/original/lumenly/dashboard.svg\",\"alt\":\"Product shot\"},\"style\":{\"width\":\"200px\",\"height\":\"200px\",\"background\":\"transparent\",\"borderWidth\":\"0px\"}}",
  },
  {
    // The image allowlist is a path whitelist. Without the original asset root, every owned
    // illustration in the Store build renders as an empty box.
    file: "src/lib/ast/validate.ts",
    from: "const SAFE_SRC = /^(\\/(brandimg|",
    to: "const SAFE_SRC = /^(\\/(original|brandimg|",
  },
];

const copyMisses = [];
for (const fix of COPY_FIXES) {
  const p = join(target, fix.file);
  const text = readFileSync(p, "utf8");
  if (text.includes(fix.to)) continue;
  if (!text.includes(fix.from)) {
    copyMisses.push(fix);
    continue;
  }
  writeFileSync(p, text.replace(fix.from, fix.to));
}

const walk = (dir, out = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (SKIP.has(e.name)) continue;
      walk(p, out);
    } else if (/\.(ts|tsx|js|mjs|jsx)$/.test(e.name)) {
      out.push(p);
    }
  }
  return out;
};

const all = walk(target);
const exists = (p) => existsSync(p) && statSync(p).isFile();

function resolveSpec(fromFile, spec) {
  let base;
  if (spec.startsWith("@/")) base = join(target, "src", spec.slice(2));
  else if (spec.startsWith(".")) base = resolve(dirname(fromFile), spec);
  else return null;
  const tries = [base, base + ".ts", base + ".tsx", base + ".js", base + ".json", join(base, "index.ts"), join(base, "index.tsx")];
  for (const t of tries) if (exists(t)) return t;
  return null;
}

function importsOf(file) {
  const text = readFileSync(file, "utf8");
  const specs = new Set();
  for (const m of text.matchAll(/from\s+["']([^"']+)["']/g)) specs.add(m[1]);
  for (const m of text.matchAll(/import\(\s*["']([^"']+)["']\s*\)/g)) specs.add(m[1]);
  return [...specs];
}

const PROTECTED = new Set([
  join(target, "src/lib/ast/templates/loaders.ts"),
  join(target, "src/lib/ast/templates/catalog.ts"),
  join(target, "src/lib/ast/templates/catalog-types.ts"),
  join(target, "src/lib/ast/templates/catalog-meta.gen.ts"),
]);

const roots = all.filter((f) => f.includes("/src/app/") || f.includes("/src/components/"));
const seen = new Set(roots);
const queue = [...roots];
const missing = [];
while (queue.length) {
  const file = queue.shift();
  for (const spec of importsOf(file)) {
    const hit = resolveSpec(file, spec);
    if (hit === null) {
      if (spec.startsWith("@/") || spec.startsWith(".")) missing.push({ file, spec });
      continue;
    }
    if (!seen.has(hit)) {
      seen.add(hit);
      queue.push(hit);
    }
  }
}

const templatesDir = join(target, "src/lib/ast/templates");
const dead = all.filter((f) => dirname(f) === templatesDir && !seen.has(f) && !PROTECTED.has(f));
for (const f of dead) {
  rmSync(f, { force: true });
  removed.push(f.slice(target.length + 1));
}

// src/lib/codegen emits source text, so its import-shaped strings are not real imports.
const missingReal = missing.filter(
  (m) => !dead.some((d) => d.endsWith(basename(m.file))) && existsSync(m.file) && !m.file.includes("/src/lib/codegen/"),
);

console.log(`store-tree: ${target}`);
console.log(`  removed ${removed.length} paths`);
for (const r of removed) console.log(`    - ${r}`);
if (missingReal.length) {
  console.log(`\nSTORE TREE FAIL: ${missingReal.length} import(s) point at files that no longer exist`);
  for (const m of missingReal.slice(0, 40)) console.log(`    ${m.file.slice(target.length + 1)} -> ${m.spec}`);
  process.exit(1);
}
if (copyMisses.length) {
  console.log(`\nSTORE TREE FAIL: ${copyMisses.length} copy fix(es) no longer match the source`);
  for (const m of copyMisses) console.log(`    ${m.file}: expected to find ${JSON.stringify(m.from.slice(0, 60))}`);
  process.exit(1);
}
console.log(`  copy: ${COPY_FIXES.length} store-only rewrites applied`);
console.log("  every import in the app resolves");
console.log("\nnext:");
console.log(`  cd ${target} && npm ci && npx next build`);
console.log(`  node scripts/store-gate.mjs ${target}/.next/standalone`);
console.log(`  node scripts/store-gate.mjs ${target}/public`);
console.log(`  npx electron-builder --win --config electron-builder.store.yml`);
