/** Shop family: validate every brand JSON in src/brands/<shop-domain>/. Exit 1 on any error.
 *  Checks: schema (ajv), id/file consistency, duplicates (id, name, site host), verified/v
 *  consistency, no forbidden visible wording, image path conventions, duplicate image paths
 *  across the whole library, and basic theme contrast (main text/background pairs).
 *  Usage: npx tsx scripts/factory-shop-check.ts [domain] */
import fs from "fs";
import path from "path";
import Ajv from "ajv";

const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile(JSON.parse(fs.readFileSync(path.join(process.cwd(), "src/factory/families/shop/brand.schema.json"), "utf8")));
const root = path.join(process.cwd(), "src/brands");
const SHOP_DOMAINS = ["supermarket", "beauty", "fashion", "marketplace", "electronics", "automotive"];
const only = process.argv[2];
const errs: string[] = [];
const ids = new Map<string, string>();
const names = new Map<string, string>();
const hosts = new Map<string, string>();
const images = new Map<string, string>();

const hex2rgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const lum = (h: string) => {
  const [r, g, b] = hex2rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x); return (l1 + 0.05) / (l2 + 0.05); };

const domains = (fs.existsSync(root) ? fs.readdirSync(root) : []).filter((d) => SHOP_DOMAINS.includes(d) && fs.statSync(path.join(root, d)).isDirectory());
let brands = 0, products = 0, productsV = 0, photos = 0;
for (const d of domains) {
  if (only && d !== only) continue;
  for (const f of fs.readdirSync(path.join(root, d)).filter((x) => x.endsWith(".json"))) {
    const at = `${d}/${f}`; const e = (m: string) => errs.push(`${at}: ${m}`);
    let b: any; try { b = JSON.parse(fs.readFileSync(path.join(root, d, f), "utf8")); } catch { e("invalid JSON"); continue; }
    brands++;
    if (!validate(b)) for (const er of validate.errors ?? []) e(`schema: ${er.instancePath || "/"} ${er.message}`);
    if (b.domain !== d) e(`domain "${b.domain}" is not the folder "${d}"`);
    if (f !== b.id + ".json") e("file name must be <id>.json");
    if (ids.has(b.id)) e(`duplicate id, also in ${ids.get(b.id)}`); else ids.set(b.id, at);
    const nm = String(b.name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (names.has(nm)) e(`duplicate brand name, also in ${names.get(nm)}`); else names.set(nm, at);
    const host = String(b.site ?? "").replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
    if (hosts.has(host)) e(`duplicate site host ${host}, also in ${hosts.get(host)}`); else hosts.set(host, at);
    // theme contrast: the pairs text actually renders on
    const th = b.theme ?? {};
    for (const [fg, bg, min, label] of [
      [th.ink, th.bg, 4.5, "ink on bg"], [th.ink, th.card, 4.5, "ink on card"],
      [th.mute, th.bg, 3, "mute on bg"], [th.accentFg, th.accent, 3, "accentFg on accent"],
      [th.navInk, th.navBg, 4.5, "navInk on navBg"], [th.heroInk, th.heroBg, 4.5, "heroInk on heroBg"],
    ] as const) {
      if (fg && bg && contrast(fg, bg) < min) e(`contrast ${label} = ${contrast(fg, bg).toFixed(2)} (need ${min})`);
    }
    const used = [b.logo?.image, b.hero?.image, ...(b.departments ?? []).flatMap((c: any) => c.products.flatMap((p: any) => [p.image, ...(p.images ?? [])]))].filter(Boolean);
    for (const u of used) {
      if (!/^(https:\/\/|\/brandlogos\/|\/brandimg\/|data:image\/svg\+xml;base64,)/.test(u)) e(`image must be https or cached path: ${String(u).slice(0, 50)}`);
      const prev = images.get(u);
      if (prev) e(`image ${u} already used by ${prev} - no image may be reused in the library`);
      else images.set(u, at);
    }
    for (const t of [b.hero?.headline, b.hero?.sub, b.promo, b.about?.body, b.blurb, ...(b.departments ?? []).flatMap((c: any) => c.products.flatMap((p: any) => [p.name, p.desc]))]) {
      if (/approx|unverified|not verified|typical|estimate|placeholder|\bdemo\b|display only|simulated|\bsample\b|lorem/i.test(String(t ?? ""))) e(`visible text has forbidden wording: ${String(t).slice(0, 60)}`);
    }
    if (!b.logo?.text) e("logo.text required");
    for (const c of b.departments ?? []) {
      for (const p of c.products ?? []) {
        products++; if (p.v) productsV++; if (p.image) photos++;
        if (p.v && !p.price) e(`product "${String(p.name).slice(0, 40)}" is v:true but has no price`);
        if (b.verified === "no" && p.v) e("verified:no brand cannot have v:true products");
        if (b.verified === "yes" && !p.v) e(`verified:yes but product "${String(p.name).slice(0, 40)}" is not v:true`);
        if (String(p.name).length > 120) e(`product name over 120 chars (truncation risk): ${String(p.name).slice(0, 50)}`);
      }
    }
    if (b.verified !== "no" && !(b.assets?.sources ?? []).length) e("verified yes/partial needs sources");
  }
}
console.log(`checked ${brands} brands: ${products} products (${productsV} verified), ${photos} photos`);
if (errs.length) { console.log("ERRORS:"); for (const e of errs) console.log(" -", e); process.exit(1); }
console.log("OK");
