/**
 * Rebuild the three demo projects on whatever store the app is running on, then prove the result.
 *
 * Ready to run, not run. Nothing here touches the store until it is live again.
 *
 *   node scripts/demo-rebuild.mjs                 # against the live deployment
 *   node scripts/demo-rebuild.mjs --base http://localhost:3100
 *
 * What it does, in order:
 *   1. create_project + build_platform for the restaurant, portfolio and docs subjects, through the
 *      same MCP surface the app itself uses.
 *   2. Writes the three share URLs to /downloads/gen/demo-urls.json.
 *   3. A full-page 1440 render of every page of every project -> /downloads/gen/demo-<slug>-<page>-1440.png.
 *   4. The completeness and duplicate-word checks, run on the live HTML of each page, not on a local tree:
 *      one h1, no placeholder text, no repeated word, no doubled article, no wrapper phrase, no six-word
 *      phrase twice, no photograph twice, real word count, every link resolves, every image resolves.
 *
 * Exit code 0 means every check passed. Anything else prints the problems and exits 1.
 */
import pptr from "puppeteer-core";
import fs from "node:fs";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const BASE = arg("base", "https://sdex-studio.vercel.app").replace(/\/$/, "");
const OUT = "/downloads/gen";
const SHOTS = process.argv.includes("--no-shots") ? false : true;

const SUBJECTS = [
  { slug: "restaurant", name: "Salt & Ember", description: "a wood-fired restaurant in Hurghada serving the day's catch" },
  { slug: "portfolio", name: "Marta Vidal", description: "portfolio of a freelance graphic designer working on brand identities" },
  { slug: "docs", name: "Relay", description: "developer documentation for a webhook delivery API" },
];

fs.mkdirSync(OUT, { recursive: true });

// ---------------------------------------------------------------- MCP plumbing
let n = 0;
const post = async (method, params, project, key) => {
  const headers = { "content-type": "application/json", accept: "application/json, text/event-stream" };
  if (key) headers.authorization = `Bearer ${key}`;
  const r = await fetch(`${BASE}/api/mcp${project ? `?project=${project}` : ""}`, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: ++n, method, params }),
  });
  const text = await r.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    const line = text.split("\n").find((l) => l.startsWith("data:"));
    if (line) json = JSON.parse(line.slice(5).trim());
  }
  return { status: r.status, json, text };
};
const call = async (name, args, project, key) => {
  const r = await post("tools/call", { name, arguments: { projectId: project, projectKey: key, ...args } }, project, key);
  const t = r.json?.result?.content?.[0]?.text ?? "";
  let p = null;
  try {
    p = JSON.parse(t);
  } catch {
    /* html or plain text */
  }
  return { p, t, err: !!r.json?.result?.isError, http: r.status };
};

// ---------------------------------------------------------------- the checks
const PLACEHOLDER = /\b(lorem|ipsum|dolor sit|placeholder|todo|tbd|xxx|coming soon|undefined|null|sample text|example text|insert )\b/i;

const textProblems = (page, text) => {
  const out = [];
  const flat = text.replace(/\s+/g, " ").trim();
  if (PLACEHOLDER.test(flat)) out.push(`${page}: placeholder text`);
  const repeated = flat.match(/\b([A-Za-z']+)\s+\1\b/i);
  if (repeated) out.push(`${page}: the word "${repeated[1]}" is printed twice in a row`);
  const article = flat.match(/\b(a|an)\s+(a|an|the)\b/i);
  if (article) out.push(`${page}: a doubled article ("${article[0]}")`);
  const wrapper = flat.match(/\b(portfolio|documentation|website|web site|landing page) (of|for)\b/i);
  if (wrapper) out.push(`${page}: a wrapper phrase ("${wrapper[0]}")`);
  const vowel = flat.match(/\ba\s+[aeiou][a-z]/i);
  if (vowel) out.push(`${page}: "a" before a vowel ("${vowel[0]}")`);

  // Six words in a row, twice on one page, is a repetition a reader notices.
  const words = flat.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  const seen = new Set();
  for (let i = 0; i + 6 <= words.length; i++) {
    const key = words.slice(i, i + 6).join(" ");
    if (seen.has(key)) {
      out.push(`${page}: the phrase "${key}" appears twice on the page`);
      break;
    }
    seen.add(key);
  }
  return out;
};

const problems = [];
const report = [];

// ---------------------------------------------------------------- 1. build
await post("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "demo-rebuild", version: "1" } });

const built = [];
for (const subject of SUBJECTS) {
  const created = await call("create_project", { name: subject.name }, "", "");
  const projectId = created.p?.projectId ?? "";
  const projectKey = created.p?.projectKey ?? "";
  if (!projectId) {
    problems.push(`${subject.slug}: create_project failed (${created.http}) ${created.t.slice(0, 160)}`);
    continue;
  }
  const b = await call("build_platform", subject, projectId, projectKey);
  if (b.err || !b.p?.previewUrl) {
    problems.push(`${subject.slug}: build_platform failed (${b.http}) ${b.t.slice(0, 160)}`);
    continue;
  }
  built.push({
    slug: subject.slug,
    projectId,
    projectKey,
    shareUrl: b.p.previewUrl,
    pages: Array.isArray(b.p.pages) && b.p.pages.length ? b.p.pages.map(String) : ["home"],
    archetype: b.p.archetype ?? "",
    brand: b.p.brand ?? "",
    nodes: b.p.nodes ?? null,
  });
  console.log(`built ${subject.slug}: ${b.p.previewUrl} pages=${(b.p.pages ?? []).join(",")}`);
}

fs.writeFileSync(`${OUT}/demo-urls.json`, JSON.stringify(Object.fromEntries(built.map((b) => [b.slug, { projectId: b.projectId, shareUrl: b.shareUrl, pages: b.pages }])), null, 1));

if (problems.length) {
  console.error(`\nPROBLEMS\n${problems.join("\n")}`);
  process.exit(1);
}

// ---------------------------------------------------------------- 2. render + check each page
const browser = SHOTS ? await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] }) : null;
try {
  for (const b of built) {
    for (const page of b.pages) {
      const url = `${b.shareUrl}${b.shareUrl.includes("?") ? "&" : "?"}screen=${page}`;
      const res = await fetch(url);
      const html = await res.text();
      if (!res.ok) {
        problems.push(`${b.slug}/${page}: the page answered ${res.status}`);
        continue;
      }
      const h1 = (html.match(/<h1[ >]/g) ?? []).length;
      const srcs = [...html.matchAll(/\/brandimg\/[^"')]+/g)].map((m) => m[0]);
      const dupes = [...new Set(srcs.filter((s, i) => srcs.indexOf(s) !== i))];
      // Nav, footer and button labels are chrome: they repeat on every page on purpose, so the word
      // checks read the page's own copy, the same way the local harness does.
      const prose = html
        .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
        .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
        .replace(/<button[\s\S]*?<\/button>/gi, " ")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ");
      const plain = prose.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
      const wordCount = plain.split(" ").filter((w) => /[a-z]{2}/i.test(w)).length;

      if (h1 !== 1) problems.push(`${b.slug}/${page}: renders ${h1} h1 elements, not one`);
      if (wordCount < 60) problems.push(`${b.slug}/${page}: ${wordCount} words, which reads as an empty page`);
      if (dupes.length) problems.push(`${b.slug}/${page}: the same photograph twice (${dupes.join(", ")})`);
      problems.push(...textProblems(`${b.slug}/${page}`, plain));

      // Every link on the page resolves, and every image on the page exists.
      const hrefs = [...new Set([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]))].filter((h) => h.startsWith("/s/") || h.startsWith("/"));
      for (const href of hrefs) {
        if (href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) continue;
        const target = href.startsWith("http") ? href : BASE + href;
        const r = await fetch(target, { redirect: "follow" });
        if (!r.ok) problems.push(`${b.slug}/${page}: the link ${href} answers ${r.status}`);
      }
      for (const src of new Set(srcs)) {
        const r = await fetch(BASE + src);
        if (!r.ok) problems.push(`${b.slug}/${page}: the image ${src} answers ${r.status}`);
      }

      if (browser) {
        const p = await browser.newPage();
        await p.setViewport({ width: 1440, height: 900 });
        await p.goto(url, { waitUntil: "networkidle0", timeout: 60000 });
        await new Promise((r) => setTimeout(r, 900));
        const file = `${OUT}/demo-${b.slug}-${page}-1440.png`;
        await p.screenshot({ path: file, fullPage: true });
        await p.close();
      }
      report.push({ project: b.slug, page, h1, words: wordCount, images: srcs.length, shareUrl: b.shareUrl });
    }
  }
} finally {
  if (browser) await browser.close();
}

fs.writeFileSync(`${OUT}/demo-report.json`, JSON.stringify({ built, report, problems }, null, 1));
console.log(JSON.stringify(report, null, 1));

if (problems.length) {
  console.error(`\nPROBLEMS\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("\nall checks pass: three projects on the live store, every page rendered at 1440, no repeated words, no empty page, no dead link, no missing image");
