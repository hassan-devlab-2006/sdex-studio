/**
 * Validate every brand JSON in brands/ against brand.schema.json.
 * Usage: npx tsx src/factory/families/booking/check.ts
 * Also checks the generator rules that a schema cannot see: duplicate ids and names,
 * unknown filter flags, links that point at routes the generator does not render,
 * and copy that must not reach the page.
 */
import fs from "node:fs";
import path from "node:path";
import Ajv from "ajv";
import { bookingSite } from "./gen";
import type { BookingBrand } from "./schema";

const here = path.dirname(new URL(import.meta.url).pathname);
const ajv = new Ajv({ allErrors: true, strict: false });
const validate = ajv.compile(JSON.parse(fs.readFileSync(path.join(here, "brand.schema.json"), "utf8")));
const ROUTES = ["home", "results", "detail", "book", "done", "offers", "places", "account", "help", "about"];
const HEDGE = /verified|approximate|approx\.|unverified|placeholder|typical|estimate|generic item|see the official|demo|simulat|sample|mock|this template|rates at the next step|price on request|from each property page|listed on the property page|published on the .*page/i;

const dir = path.join(here, "brands");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
const ids = new Map<string, string>();
const names = new Map<string, string>();
const errs: string[] = [];
const warn: string[] = [];
const imgOwners = new Map<string, string>();

for (const f of files) {
  const at = `brands/${f}`;
  let b: BookingBrand;
  try {
    b = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as BookingBrand;
  } catch {
    errs.push(`${at}: invalid JSON`);
    continue;
  }
  if (!validate(b)) for (const e of validate.errors ?? []) errs.push(`${at}: schema ${e.instancePath || "/"} ${e.message}`);
  if (f !== b.id + ".json") errs.push(`${at}: file name must be <id>.json`);
  if (ids.has(b.id)) errs.push(`${at}: duplicate id, also in ${ids.get(b.id)}`);
  else ids.set(b.id, at);
  const nm = (b.name ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (names.has(nm)) errs.push(`${at}: duplicate brand name, also in ${names.get(nm)}`);
  else names.set(nm, at);
  if (b.verified !== "no" && !(b.assets?.sources ?? []).length) errs.push(`${at}: verified ${b.verified} needs a source url`);

  const flags = new Set(b.filters.map((x) => x.flag));
  for (const l of b.listings.items) for (const lk of l.lacks) if (!flags.has(lk)) errs.push(`${at}: listing ${l.id} lacks "${lk}" but no filter uses it`);
  const listingIds = new Set(b.listings.items.map((l) => l.id));
  for (const p of b.places.items) if (!listingIds.has(p.id)) errs.push(`${at}: place ${p.id} has no listing`);
  for (const o of b.offers.items) if (!ROUTES.includes(o.go)) errs.push(`${at}: offer "${o.title}" goes to unknown route ${o.go}`);
  for (const n of b.nav) if (!ROUTES.includes(n.go)) errs.push(`${at}: nav "${n.label}" goes to unknown route ${n.go}`);
  if (b.listings.items.length > 6) warn.push(`${at}: ${b.listings.items.length} listings, the generator renders up to 6 detail pages well`);

  const tree = JSON.stringify(bookingSite(b));
  const texts: string[] = [];
  (function walk(node: { props?: Record<string, string>; children?: unknown[] }) {
    const t = node.props?.text;
    if (typeof t === "string" && t) texts.push(t);
    for (const c of (node.children ?? []) as { props?: Record<string, string>; children?: unknown[] }[]) walk(c);
  })(tree as never);
  for (const t of texts) if (HEDGE.test(t)) errs.push(`${at}: visible text hedges about the data: "${t.slice(0, 60)}"`);
  if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(texts.join(" "))) errs.push(`${at}: emoji in visible text`);

  /* No photo is ever shared between brands, and no image repeats in one rendered view.
     A view is a screen plus the showIf conditions along the path, so the same room photo
     may sit on different hotel pages but never twice on the page a visitor sees. */
  const viewImgs = (root: unknown): Map<string, string[]> => {
    const out = new Map<string, string[]>();
    const add = (key: string, u: string) => out.set(key, [...(out.get(key) ?? []), u]);
    const collect = (node: any, screen: string, conds: string[]) => {
      const c2 = typeof node.props?.showIf === "string" ? [...conds, node.props.showIf] : conds;
      if (typeof node.props?.src === "string" && node.props.src) add(screen + "|" + c2.sort().join("&"), node.props.src);
      for (const c of node.children ?? []) collect(c, screen, c2);
    };
    const walkScreens = (node: any) => {
      if (node.type === "Screen") {
        collect(node, String(node.name ?? node.props?.name ?? "screen"), []);
        return;
      }
      for (const c of node.children ?? []) walkScreens(c);
    };
    walkScreens(root);
    return out;
  };
  for (const [view, bucket] of viewImgs(tree)) {
    const seen = new Map<string, number>();
    for (const u of bucket) seen.set(u, (seen.get(u) ?? 0) + 1);
    for (const [u, n] of seen) if (n > 1) errs.push(`${at}: image appears ${n} times in one view (${view.split("|")[0]}): ${u.slice(0, 60)}`);
    for (const u of bucket) {
      const o = imgOwners.get(u);
      if (o && o !== at) errs.push(`${at}: image shared with ${o}: ${u.slice(0, 60)}`);
      else imgOwners.set(u, at);
    }
  }
}

const good = files.length - new Set(errs.map((e) => e.split(":")[0])).size;
console.log(`${files.length} brand file(s): ${good} clean`);
for (const w of warn) console.log("WARN", w);
for (const e of errs) console.log("ERR ", e);
if (errs.length) process.exit(1);
console.log("OK");
