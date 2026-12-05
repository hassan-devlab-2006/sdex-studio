/** FROZEN. Usage: npx tsx scripts/factory-check.ts [domain]. Checks every brand JSON. Exit 1 on any error. */
import fs from "fs";
import path from "path";
import Ajv from "ajv";
const ajv = new Ajv({ allErrors: true });
// Per-family schemas: src/factory/families/<family>/{family.json, brand.schema.json}. A domain belongs to exactly one family.
const famDir = path.join(process.cwd(), "src/factory/families");
const famOf: Record<string, { id: string; validate: any }> = {};
for (const f of fs.readdirSync(famDir).filter((x) => fs.existsSync(path.join(famDir, x, "family.json")))) {
  const def = JSON.parse(fs.readFileSync(path.join(famDir, f, "family.json"), "utf8"));
  const v = ajv.compile(JSON.parse(fs.readFileSync(path.join(famDir, f, "brand.schema.json"), "utf8")));
  for (const dom of Object.keys(def.domains)) { if (famOf[dom]) throw new Error("domain " + dom + " is in two families"); famOf[dom] = { id: def.id, validate: v }; }
}
const PENDING = process.env.BRANDS_PENDING === "1"; // BRANDS_PENDING=1 checks src/brands-pending
const GATE = process.env.GATE === "1"; // GATE=1 enforces the library gate (off until the second pass is done)
const root = path.join(process.cwd(), PENDING ? "src/brands-pending" : "src/brands");
/** LIBRARY GATE: a brand is shown in the library only with a real menu (>= MIN_V verified items) or real photos (>= MIN_PHOTOS non-logo images and >= 3 items). Otherwise it must live in src/brands-pending. */
const MIN_V = 5, MIN_PHOTOS = 3;
const only = process.argv[2];
const DOMAINS = (fs.existsSync(root) ? fs.readdirSync(root) : []).filter((d) => fs.statSync(path.join(root, d)).isDirectory());
const hex = /^#[0-9a-fA-F]{6}$/;
const money = /^$|^[^\d\s-]{0,4}\s?\d[\d,]*(\.\d+)?(\s?[A-Za-z]{2,4})?$/;
const errs: string[] = []; const ids = new Map<string, string>(); const names = new Map<string, string>();
const stats: Record<string, { n: number; yes: number; partial: number; no: number; items: number; itemsV: number; images: number }> = {};
for (const d of DOMAINS) {
  if (only && d !== only) continue;
  stats[d] = { n: 0, yes: 0, partial: 0, no: 0, items: 0, itemsV: 0, images: 0 };
  for (const f of fs.readdirSync(path.join(root, d)).filter((x) => x.endsWith(".json"))) {
    const at = `${d}/${f}`; const e = (m: string) => errs.push(`${at}: ${m}`);
    let b: any; try { b = JSON.parse(fs.readFileSync(path.join(root, d, f), "utf8")); } catch { e("invalid JSON"); continue; }
    stats[d].n++;
    const fam = famOf[d]; if (!fam) { e(`domain folder "${d}" is not declared by any family (src/factory/families/*/family.json)`); continue; }
    if (!fam.validate(b)) for (const er of fam.validate.errors ?? []) e(`schema: ${er.instancePath || "/"} ${er.message}`);
    if (b.domain != null && b.domain !== d) e(`domain "${b.domain}" is not the folder "${d}" (misfiled)`);
    if (f !== b.id + ".json") e("file name must be <id>.json");
    if (!/^[a-z0-9_-]+$/.test(b.id ?? "")) e("bad id");
    if (ids.has(b.id)) e(`duplicate id, also in ${ids.get(b.id)}`); else ids.set(b.id, at);
    const nm = String(b.name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!nm) e("missing name"); else if (names.has(nm)) e(`duplicate brand name, also in ${names.get(nm)}`); else names.set(nm, at);
    if (fam.id !== "food") { // non-food family: shared rules only (its own schema checks the shape)
      for (const k of ["country", "site", "blurb", "note"]) if (!b[k] || typeof b[k] !== "string") e(`missing ${k}`);
      if (!/^https:\/\//.test(b.site ?? "")) e("site must be the real https URL");
      if (!["yes", "partial", "no"].includes(b.verified) && !/^\d{4}-\d{2}-\d{2}$/.test(b.verified)) e("verified must be yes|partial|no or a YYYY-MM-DD date"); else if (["yes","partial","no"].includes(b.verified)) stats[d][b.verified as "yes"]++;
      const vis = JSON.stringify({ ...b, note: undefined, assets: undefined }).replace(/"placeholder":"[^"]*",?/g, ""); // form hints are not hedging text
      if (/approx|unverified|not verified|placeholder/i.test(vis)) e("visible text must not say approximate/unverified/placeholder");
      continue;
    }
    for (const k of ["country", "site", "blurb", "note"]) if (!b[k] || typeof b[k] !== "string") e(`missing ${k}`);
    if (!/^https:\/\//.test(b.site ?? "")) e("site must be the real https URL");
    if (!["yes", "partial", "no"].includes(b.verified)) e("verified must be yes|partial|no"); else stats[d][b.verified as "yes"]++;
    const th = b.theme ?? {};
    for (const k of ["bg", "ink", "mute", "line", "card", "accent", "accentFg", "navBg", "navInk", "heroBg", "heroInk"]) if (!hex.test(th[k] ?? "")) e(`theme.${k} must be #rrggbb`);
    const srcs: string[] = (b.assets?.sources ?? []).map((s: any) => s.url);
    if (!Array.isArray(b.assets?.sources) || !Array.isArray(b.assets?.missing)) e("assets.sources and assets.missing arrays required");
    for (const s of b.assets?.sources ?? []) if (!/^https:\/\//.test(s.url ?? "") || !s.what) e("each source needs what + https url");
    if (b.verified !== "no" && !srcs.length) e("verified yes/partial needs at least one source url");
    const used = [b.logo?.image, b.hero?.image, ...(b.categories ?? []).flatMap((c: any) => c.items.map((i: any) => i.image))].filter(Boolean);
    for (const u of used) { stats[d].images++; if (!/^(https:\/\/|\/brandlogos\/|\/brandimg\/|data:image\/svg\+xml;base64,)/.test(u)) e(`image must be https or an svg data URI: ${u.slice(0, 40)}`); }
    if (GATE) {
      const items: any[] = (b.categories ?? []).flatMap((c: any) => c.items ?? []);
      const nv = items.filter((i) => i.v).length;
      const photos = [b.hero?.image, ...items.map((i) => i.image)].filter(Boolean).length;
      if (!(nv >= MIN_V || (photos >= MIN_PHOTOS && items.length >= 3))) e(`library gate: ${nv} verified items, ${photos} photos (need ${MIN_V}+ verified items, or ${MIN_PHOTOS}+ photos with 3+ items). Move to src/brands-pending/${d}/`);
    }
    for (const t of [b.hero?.sub, b.promo, b.about?.body, ...(b.categories ?? []).flatMap((c: any) => c.items.map((i: any) => i.name))]) if (/approx|unverified|not verified|typical|estimate|placeholder/i.test(String(t ?? ""))) e(`visible text must not say approximate/unverified: ${String(t).slice(0, 50)}`);
    if (!b.logo?.text) e("logo.text required");
    if (!b.categories?.length) e("categories required");
    for (const c of b.categories ?? []) {
      if (!c.title || !c.items?.length) e("empty category");
      for (const i of c.items ?? []) {
        stats[d].items++; if (i.v) stats[d].itemsV++;
        if (!i.name) e("item without name");
        if (typeof i.price !== "string" || !money.test(i.price)) e(`item "${i.name}" price "${i.price}" not a price or ""`);
        if (i.v && !i.price) e(`item "${i.name}" is v:true but has no price`);
        if (b.verified === "no" && i.v) e("verified:no brand cannot have v:true items");
        if (b.verified === "yes" && !i.v) e(`verified:yes but item "${i.name}" is not v:true`);
      }
    }
        for (const l of b.locations ?? []) if (!l.name || !l.address || !l.hours) e("location needs name, address, hours");
    if (!b.about?.title || !b.about?.body) e("about required");
    if (!["order", "reserve"].includes(b.mode)) e("mode");
  }
}
// Cross-brand image rule: a local image file may be used by ONE brand only - no shared stock photos.
{
  const imgUse = new Map<string, string[]>();
  for (const d of DOMAINS) for (const f of fs.readdirSync(path.join(root, d)).filter((x) => x.endsWith(".json"))) {
    const txt = fs.readFileSync(path.join(root, d, f), "utf8");
    const bid = f.replace(/\.json$/, "");
    for (const m of txt.matchAll(/\/(?:brandimg|brandlogos)\/[\w./-]+\.(?:svg|png|jpe?g|webp|gif)/g)) {
      const arr = imgUse.get(m[0]) ?? []; if (!arr.includes(bid)) arr.push(bid); imgUse.set(m[0], arr);
    }
  }
  for (const [u, brands] of imgUse) if (brands.length > 1) errs.push(`image ${u} is used by more than one brand (${brands.join(", ")}). No shared stock photos.`);
}

// Cross-domain duplicate pass (always over every domain, even when a single domain is checked): a brand lives in ONE domain only.
{
  const norm = (n: string) => n.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9 ]/g, "").replace(/\b(coffee|cafe|caf|restaurants?|the|burgers?|a manger|bakery|co)\b/g, "").replace(/\s+/g, "");
  const seen = new Map<string, string>();
  for (const d of DOMAINS) for (const f of fs.readdirSync(path.join(root, d)).filter((x) => x.endsWith(".json"))) {
    let b: any; try { b = JSON.parse(fs.readFileSync(path.join(root, d, f), "utf8")); } catch { continue; }
    const host = String(b.site ?? "").replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
    for (const k of ["name:" + norm(String(b.name ?? "")), "site:" + host]) {
      const o = seen.get(k); const at = `${d}/${f}`;
      if (o && o.split("/")[0] !== d && (!only || only === d || only === o.split("/")[0])) errs.push(`${at}: cross-domain duplicate of ${o} (${k}). A brand lives in one domain only.`);
      else if (!o) seen.set(k, at);
    }
  }
}
// Standing rule: a visible brand (not in the hidden list) must have at least one own local image, and every local image a brand references must exist in public/.
{
  const HIDDEN_CK = new Set<string>(JSON.parse(fs.readFileSync(path.join(process.cwd(), "src/factory/hidden-brands.json"), "utf8")) as string[]);
  for (const d of DOMAINS) for (const f of fs.readdirSync(path.join(root, d)).filter((x) => x.endsWith(".json"))) {
    const txt = fs.readFileSync(path.join(root, d, f), "utf8");
    const bid = f.replace(/\.json$/, "");
    const own = [...txt.matchAll(/\/(?:brandimg|brandlogos)\/[\w./-]+\.(?:svg|png|jpe?g|webp|gif)/g)].map((m) => m[0]);
    for (const u of own) if (!fs.existsSync(path.join(process.cwd(), "public", u))) errs.push(`${d}/${f}: image ${u} is missing from public/`);
    if (["fastfood", "restaurants", "cafes"].includes(d) && !HIDDEN_CK.has(bid) && !own.some((u) => u.startsWith("/brandimg/"))) errs.push(`${d}/${f}: visible brand has no own photos (hide it or remove it).`);
  }
}
// Landing structure: every visible brand declares its own section order; no two brands in one domain may share it.
{
  const HIDDEN_SEC = new Set<string>(JSON.parse(fs.readFileSync(path.join(process.cwd(), "src/factory/hidden-brands.json"), "utf8")) as string[]);
  const orders = new Map<string, Map<string, string>>();
  for (const d of DOMAINS) {
    if (only && d !== only) continue;
    const seen = orders.get(d) ?? new Map<string, string>(); orders.set(d, seen);
    for (const f of fs.readdirSync(path.join(root, d)).filter((x) => x.endsWith(".json"))) {
      let b: any; try { b = JSON.parse(fs.readFileSync(path.join(root, d, f), "utf8")); } catch { continue; }
      const bid = f.replace(/\.json$/, "");
      if (HIDDEN_SEC.has(bid)) continue;
      const secs = Array.isArray(b.sections) ? b.sections : [];
      if (d === "fastfood" && secs.length < 4) { errs.push(`${d}/${f}: declares ${secs.length} landing sections; every visible fast food brand must declare its own page structure (4+)`); continue; }
      if (!secs.length) continue;
      const sig = secs.map((x: any) => (typeof x === "string" ? x : (x.kind ?? x.title ?? "") + (x.variant ? ":" + x.variant : ""))).join(">");
      const other = seen.get(sig);
      if (other) errs.push(`${d}/${f}: same landing section order as ${other} (${sig}). No two brands in a domain may share a structure.`);
      else seen.set(sig, `${d}/${f}`);
    }
  }
}
// Truncated visible text: a hero/about/section string with sentence punctuation inside but no proper ending is cut off mid-sentence.
{
  const HID = new Set<string>(JSON.parse(fs.readFileSync(path.join(process.cwd(), "src/factory/hidden-brands.json"), "utf8")) as string[]);
  for (const d of DOMAINS) for (const f of fs.readdirSync(path.join(root, d)).filter((x) => x.endsWith(".json"))) {
    let b: any; try { b = JSON.parse(fs.readFileSync(path.join(root, d, f), "utf8")); } catch { continue; }
    if (HID.has(b.id) || !b.hero) continue;
    const strs: [string, string][] = [["hero.sub", b.hero.sub], ["about.body", b.about?.body], ...(b.sections ?? []).map((x: any, i: number): [string, string] => [`sections[${i}].body`, x.body])];
    for (const [k, v] of strs) { const t = String(v ?? "").trim(); if (t && !/[.!?"\u201d')\u00ae\u2122\u3002]$/.test(t) && /[.!?](\s|$)/.test(t)) errs.push(`${d}/${f}: ${k} ends mid-sentence: "...${t.slice(-40)}"`); }
  }
}
// Rendered-page rules (repeated images, text contrast): see scripts/render-check.ts
{
  const r = require("child_process").spawnSync("npx", ["tsx", "scripts/render-check.ts"], { encoding: "utf8" });
  if (r.status !== 0) errs.push(...String(r.stderr || r.stdout).split("\n").filter(Boolean).slice(0, 40).map((x: string) => "render: " + x));
}
for (const [d, s] of Object.entries(stats)) console.log(`${d}: ${s.n} brands | verified yes ${s.yes}, partial ${s.partial}, no ${s.no} | items ${s.items} (verified ${s.itemsV}) | images ${s.images}`);
if (errs.length) { console.error(errs.length + " ERRORS:\n" + errs.slice(0, 60).join("\n")); process.exit(1); }
console.log("OK: no errors, no duplicates, no misfiled brands");
