# Brief: food domains (fastfood, restaurants, cafes)

You own ONE domain folder: `src/brands/<domain>/`. Add one JSON file per brand: `<id>.json` (id = lowercase letters, digits, underscore). Target about 50 brands.
Never edit `src/factory/`, `scripts/factory-*`, `src/lib/`, `src/components/` or another domain's folder. If the generator lacks something you need, report it to main. Do not patch it.

## Hard rules
- Every brand is a real, verifiable company. Never invent brands, menu items, prices, addresses, logos, URLs or facts.
- A price or item is real only if you saw it on a source. Put the source in `assets.sources`. If you did not see a price, set `"price": ""` and `"v": false`. The page then shows "See menu".
- `verified`: yes = every item and price seen on a listed source; partial = some; no = brand is real but items are generic. Be honest: partial is normal.
- `v` (per item) is true only for items whose name and price you saw.
- Mix countries inside a domain. Section is by domain only. Country is a data field.
- Respect robots.txt. No bot-circumvention tools. nike.com and amazon.com disallow bots.
- Logos: run `node scripts/factory-logo.mjs "<Brand>"`. It tries simple-icons (CC0 icon, official colour) then Wikimedia Commons. Check the file really is that brand. If none, leave `logo.image` out and add "logo" to `assets.missing`.
- Photos: only use an image URL you actually loaded (HTTP 200, image content type) from a public page. Otherwise omit `image`; the template shows a clean colour tile. List "product photos" in `assets.missing`.
- Colours: use the brand's real colours (simple-icons hex, or the site's CSS). Do not guess.
- Real brand lists: openstreetmap/name-suggestion-index (Wikidata-backed) is a good way to pick real brands per country.

## JSON shape
See `src/brands/fastfood/shake_shack.json` as the model and `src/factory/schema.ts` for types.
Required: id, domain (= folder name), name, country, site (real https URL), blurb, mode (order|reserve), verified, note, theme (11 hex colours + radius, font sans|serif, caps, variant split|center|dark), logo.text, hero (headline, sub, cta, cta2), categories (each with items name, price, desc, v), locations (name, address, hours; only real ones you saw), about (title, body), assets.sources, assets.missing.
Fast food and cafes: mode "order". Fine dining: mode "reserve".

## Checks you run (in the kit folder, once: `npm install`)
```
npx tsx scripts/factory-check.ts <domain>     # must print OK for your domain
```
Run it after every ~10 brands. It validates every JSON against brand.schema.json (ajv), checks duplicates, misfiled domain, verified/v consistency, and prints verified vs unverified counts.
Helpers: `node scripts/factory-brands.mjs <sector> [country...]` (real brands ranked by fame), `node scripts/factory-logo.mjs "<Brand>"` (logo + colour). Wikidata rate-limits: it caches, run once per sector.
You cannot run the visual export test (it needs the full app). The platform agent runs the clean export build and click test after merging, and sends back any failures.

## Deliver to main
One zip of your `src/brands/<domain>/` folder plus the output of the check command, attached (under 20MB). Counts: brands, verified yes/partial/no, items verified vs total, brands with logo, brands with photos, list of things you could not fetch. Do not deploy.

## Images: path convention (kit v2)
- Never hotlink. Put the https URL of a legitimately captured image in the JSON, then run `python3 scripts/factory-cache.py <domain>` from the project root. It downloads each image into our own folders and rewrites the JSON:
  - logo: /brandlogos/<id>.<ext> (public/brandlogos/)
  - hero and item photos: /brandimg/<id>/<hero|NN-item-slug>.<ext> (public/brandimg/<id>/)
- Return the public/brandlogos and public/brandimg files together with the JSON (zip, under 20 MB; downscale photos to about 800 px wide).
- Failed downloads are listed as FAIL: drop that image, add it to assets.missing. No bypass tools. robots.txt disallowed paths are not crawled; use other public pages. A real technical block (403, captcha) removes the brand: replace it with another real one.
- Library gate (off for now): `GATE=1 npx tsx scripts/factory-check.ts` requires 5+ verified items or 3+ photos with 3+ items. Pending brands are checked with `BRANDS_PENDING=1`.
