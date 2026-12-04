# Mobility brand brief (data writers)
One brand = one JSON in brands/<id>.json, validated by brand.schema.json (`npx tsx check.ts`). Real company only, appearing once in the whole library.
Pick the domain: autos (car marketplaces, dealers), homes (property portals), classifieds (general marketplaces), trips (car rental, travel).

Rules
1. Check robots.txt and a plain fetch first. Hard 403/captcha for bots or `Disallow: /` for every agent: replace the brand. Partial disallows: skip those paths (and never cache images from disallowed paths).
2. Logo: the real logo (inline SVG of the header, or the image the header loads). Photos: the brand's own item photos, cached to /brandimg/<id>/, never stock. No photo, no item.
3. Items: names and nav labels as the site shows them. Price only if the site publishes it (else ""). 4+ items per department. Spec rows are the site's own labels and values.
4. Copy: hero headline and sub are the site's own h1/h2 or meta description. No invented copy, no invented badges (badge only when the real site shows one, in its own word). No "approx", "verified", URLs, emoji in visible fields.
5. Theme: read computed styles with tools/probe.mjs (bg, ink, accent, radius, font). Fonts: put the real family first in theme.fontFamily, ship an open (OFL) stand-in unmodified under public/brandfonts/<id>/ (theme.fontFiles), list the proprietary face in assets.missing.
6. `verified` yes/partial/no with a `note` (data only), `assets.sources` (urls actually read), `assets.missing`.
7. Hero image only if the site has a sharp photo without text baked in; otherwise omit.
Tools used while building (kept out of the delivery zips): probe, render, cache lib, per-brand builders, click-test.
