// Render check for one exported learn-family brand. Usage: node render-check.mjs <port> <kind> <brandId> [shotsDir]
// Checks every route: console errors, broken images, clipped text, low-contrast text, duplicate images across the library.
import puppeteer from "puppeteer-core";
import fs from "fs";
import path from "path";
import crypto from "crypto";

const port = process.argv[2], kind = process.argv[3], bid = process.argv[4];
const shots = process.argv[5] || "/downloads/shots";
const VIEWS = {
  education: ["", "catalog", "detail", "pricing", "learn", "about", "signup", "done"],
  saas: ["", "product", "pricing", "docs", "about", "signup", "done"],
  hosting: ["", "pricing", "regions", "docs", "about", "cart", "signup", "done"],
  gym: ["", "classes", "pricing", "clubs", "about", "cart", "signup", "done"],
  marketing: ["", "work", "detail", "services", "about", "contact", "done"],
};
const brand = JSON.parse(fs.readFileSync("src/brands-learn/" + bid + ".json", "utf8"));
const skip = new Set();
if (!brand.plans.length && kind !== "hosting") skip.add("pricing");
if (!brand.docs?.steps?.length) skip.add("docs");
if (!brand.regions?.length) skip.add("regions");
if (!brand.locations?.length) skip.add("clubs");
fs.mkdirSync(shots, { recursive: true });

let fails = 0;
const bad = (m) => { fails++; console.log("FAIL", m); };

// duplicate images across the whole library (and within the brand)
const seen = new Map();
for (const dir of ["public/brandimg", "public/brandlogos"]) {
  const walk = (d) => { for (const f of fs.existsSync(d) ? fs.readdirSync(d) : []) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else { const h = crypto.createHash("md5").update(fs.readFileSync(p)).digest("hex"); if (seen.has(h)) bad(`duplicate image ${p} == ${seen.get(h)}`); else seen.set(h, p); } } };
  walk(dir);
}

const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox"] });
const p = await b.newPage();
await p.setViewport({ width: 1440, height: 950 });
const errs = [];
p.on("pageerror", (e) => errs.push(String(e)));
p.on("console", (m) => { if (m.type() === "error" && !/favicon|Failed to load resource/.test(m.text())) errs.push(m.text()); });

for (const v of VIEWS[kind]) {
  if (skip.has(v)) continue;
  await p.goto(`http://localhost:${port}/${v}`, { waitUntil: "load", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 700));
  const r = await p.evaluate(() => {
    const lum = (c) => { const [R, G, B] = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * R + 0.7152 * G + 0.0722 * B; };
    const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const a = m[1].split(",").map(Number); return { c: a.slice(0, 3), a: a.length > 3 ? a[3] : 1 }; };
    const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const x = parse(getComputedStyle(e).backgroundColor); if (x && x.a > 0.5) return x.c; } return [255, 255, 255]; };
    const out = { broken: [], clipped: [], contrast: [], disclaimer: [] };
    document.querySelectorAll("img").forEach((i) => { if (i.complete && i.naturalWidth === 0) out.broken.push(i.src); });
    document.querySelectorAll("body *").forEach((e) => {
      if (e.children.length) return;
      const t = (e.textContent || "").trim();
      if (!t || e.offsetParent === null) return;
      const cs = getComputedStyle(e);
      if (cs.overflow !== "visible" && e.scrollWidth > e.clientWidth + 2) out.clipped.push(t.slice(0, 40));
      if (cs.textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 2) out.clipped.push(t.slice(0, 40));
      const fg = parse(cs.color); if (!fg) return;
      const bg = bgOf(e);
      const l1 = lum(fg.c), l2 = lum(bg), hi = Math.max(l1, l2), lo = Math.min(l1, l2);
      const ratio = (hi + 0.05) / (lo + 0.05);
      const op = parseFloat(cs.opacity || "1");
      if (ratio * (op < 1 ? op : 1) < 3 && t.length > 2) out.contrast.push(t.slice(0, 30) + " " + ratio.toFixed(1));
    });
    const body = document.body.innerText;
    if (/\b(demo|sample|simulated|approximate|lorem|placeholder)\b/i.test(body)) out.disclaimer.push("hedge or demo word on page");
    return out;
  });
  const name = `/${v}`;
  if (r.broken.length) bad(`${name} broken images ${r.broken.join(",")}`);
  if (r.clipped.length) bad(`${name} clipped text ${[...new Set(r.clipped)].slice(0, 5).join(" | ")}`);
  if (r.contrast.length) bad(`${name} low contrast ${[...new Set(r.contrast)].slice(0, 5).join(" | ")}`);
  if (r.disclaimer.length) bad(`${name} ${r.disclaimer[0]}`);
  await p.screenshot({ path: `${shots}/${bid}-${v || "home"}.png` });
}
if (errs.length) bad("console errors: " + errs.slice(0, 3).join(" | "));
await b.close();
console.log(fails ? `${bid}: ${fails} problem(s)` : `${bid}: render check passed`);
process.exit(fails ? 1 : 0);
