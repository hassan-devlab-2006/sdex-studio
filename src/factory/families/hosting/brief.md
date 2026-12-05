# Brief: hosting family (web hosting, cloud, domains, deploy platforms)

One brand = one JSON in `src/factory/families/hosting/brands/<id>.json` (id = lowercase letters, digits, - or _). Shape: `schema.ts`, validated by `brand.schema.json` (`npx tsx src/factory/families/hosting/check.ts`).

## Hard rules
- Real company, appears once in the whole library. Real logo, real nav labels, real plan and product names, real photos from the brand's own site.
- `price` only if the site publishes it (copy the site's own currency string, for example "€ 1.60"); `per` is the site's own wording ("per month, excl. VAT"). No price: `price: ""` and `v: false`. `v` is true only when name and price were seen on a source listed in `assets.sources`.
- At least 4 items per department. A department is a real product group of the site (web hosting, cloud, storage, domains, dedicated).
- `badge` only if the real site shows it, in its own word. No invented copy, no taglines of our own, no hedging words (approximate, typical, estimate, placeholder, sample, demo).
- Images: https URL of a photo/illustration from the brand's own public page (HTTP 200, robots-allowed path), then `python3 src/factory/families/hosting/cache.py <id>` from the project root. It writes `public/brandlogos/<id>.<ext>` and `public/brandimg/<id>/...`, downscales to 1200 px, records hero width/height. A failed download is dropped and listed in `assets.missing`. No stock images, no placeholder tiles, no emoji.
- Wide banners (aspect > 2) are shown full width and uncropped under the hero text; other images use `contain`.
- Colours from the site CSS (brand variables or the most used hex). `fontFamily` is the real single-word family name.
- Nav entries map to pages: `dept-N`, `domains` (needs `domains.tlds`), `regions` (needs `regions.items`), `support`, `about`, `signin`, `cart`.
- A site that blocks all bots (hard 403 or captcha for a plain browser, or a whole-site robots disallow for every agent) is replaced. Partial disallows: skip those paths.

## Checks
```
npx tsx src/factory/families/hosting/check.ts
npx tsx src/factory/families/hosting/export.ts <id> <outDir>   # clean React/TS/Tailwind export
(cd <outDir> && npx next build)
node src/factory/families/hosting/click-test.mjs <port> <outDir>   # every control on every route, flows, layout
```
