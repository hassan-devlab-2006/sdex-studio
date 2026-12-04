// FROZEN. Real brands per sector from osmlab/name-suggestion-index (BSD-3, Wikidata-backed).
// Usage: node scripts/factory-brands.mjs <sector> [country-code ...] [--limit 80]
// sectors: fastfood restaurants cafes supermarket clothes cosmetics electronics bank hotel fuel car pharmacy gym
const MAP = { fastfood: 'amenity/fast_food', restaurants: 'amenity/restaurant', cafes: 'amenity/cafe', supermarket: 'shop/supermarket', clothes: 'shop/clothes', cosmetics: 'shop/cosmetics', electronics: 'shop/electronics', bank: 'amenity/bank', hotel: 'tourism/hotel', car: 'shop/car', pharmacy: 'amenity/pharmacy', gym: 'leisure/fitness_centre', department: 'shop/department_store' };
const args = process.argv.slice(2); const sector = args[0]; const li = args.indexOf('--limit'); const limit = li > 0 ? +args[li + 1] : 80;
const countries = args.slice(1).filter((a, i) => a !== '--limit' && args[i] !== '--limit' && !/^\d+$/.test(a)).map((c) => c.toLowerCase());
if (!MAP[sector]) { console.error('sectors: ' + Object.keys(MAP).join(' ')); process.exit(1); }
const j = await (await fetch(`https://raw.githubusercontent.com/osmlab/name-suggestion-index/main/data/brands/${MAP[sector]}.json`)).json();
const rows = j.items.filter((i) => i.tags?.['brand:wikidata']).map((i) => {
  const inc = i.locationSet?.include ?? ['001'];
  return { name: i.tags.brand || i.displayName, wikidata: i.tags['brand:wikidata'], countries: inc.join(','), website: i.tags.website || '', fame: 0 };
}).filter((r) => !countries.length || r.countries.split(',').some((c) => countries.includes(c) || c === '001'));
// Fame = number of Wikipedia language editions for the brand's Wikidata item.
const byQ = new Map();
for (const r of rows) { const e = byQ.get(r.wikidata); if (!e) byQ.set(r.wikidata, { ...r, countries: new Set(r.countries.split(',')) }); else r.countries.split(',').forEach((c) => e.countries.add(c)); }
rows.length = 0; for (const e of byQ.values()) rows.push({ ...e, countries: [...e.countries].slice(0, 12).join(',') });
const pool = rows.slice(0, 2000);
import fs from 'fs'; import os from 'os';
const CACHE = os.homedir() + '/.factory-fame.json'; const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const need = pool.filter((r) => cache[r.wikidata] === undefined);
for (let i = 0; i < need.length; i += 50) {
  const chunk = need.slice(i, i + 50); const ids = chunk.map((r) => r.wikidata).join('|');
  for (let attempt = 0; attempt < 4; attempt++) {
    try { const res = await fetch(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${ids}&props=sitelinks&format=json&origin=*`, { headers: { 'User-Agent': 'sdex-factory/1.0 (brand list)' } });
      const w = await res.json();
      for (const r of chunk) cache[r.wikidata] = Object.keys(w.entities?.[r.wikidata]?.sitelinks ?? {}).filter((k) => k.endsWith('wiki') && !['commonswiki', 'specieswiki', 'wikidatawiki'].includes(k)).length;
      break; } catch { await new Promise((r) => setTimeout(r, 4000 * (attempt + 1))); }
  }
  fs.writeFileSync(CACHE, JSON.stringify(cache)); await new Promise((r) => setTimeout(r, 1500));
}
fs.writeFileSync(CACHE, JSON.stringify(cache));
for (const r of pool) r.fame = cache[r.wikidata] ?? 0;
rows.sort((a, b) => (b.fame ?? 0) - (a.fame ?? 0) || a.name.localeCompare(b.name));
console.log(JSON.stringify(rows.slice(0, limit), null, 0).replace(/\},\{/g, '},\n{'));
console.error(`${rows.length} real brands with Wikidata IDs in ${sector}; showing ${Math.min(limit, rows.length)}. Ranked by fame (Wikipedia language editions). You still decide what is a real, well-known company.`);
