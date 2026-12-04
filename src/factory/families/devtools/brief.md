# Brief: devtools family (code hosting, CI, docs, API, editors)

One JSON per brand in `src/brands/devtools/<id>.json`, shape in `schema.ts` and `brand.schema.json`. Check: `npx tsx scripts/factory-check.ts devtools`.

## Hard rules
- Real companies only, each appears once in the whole library. Check the name against every other domain before adding.
- Everything visible comes from the brand's own site: nav labels, hero copy, product names and descriptions, plans, prices, docs text. Never invent copy, badges, prices or counts. Price is "" unless the site publishes it. A badge only if the site shows it, in its own word.
- `verified` yes/partial/no and per-item `v` follow the food family rules. Notes and sources are data only and are never rendered. No hedging words in visible text (approximate, estimate, placeholder, sample, typical).
- Images: https URLs of pictures you actually loaded from the brand's public pages, then `python3 scripts/factory-cache.py devtools && python3 scripts/devtools-cache.py` (the second step also caches feature and project images and downsizes to 900 px). No stock images. Generated title-card OG images are not product photos: leave `image` out and the generator draws a monogram tile.
- Logo: simple-icons or the brand's own svg saved under /brandlogos. No emoji anywhere.
- At least 4 items in every department (`categories[].items`). Items are the brand's real products, tools or downloads. `specs` rows are label/value pairs and wrap.
- Respect robots.txt and skip disallowed paths. A site that blocks all bots (hard 403, captcha, whole-site disallow for every agent) is replaced.
- `nav[].page` must be one of features, products, pricing, docs, projects, download, contact, about. Labels are the site's own words. A page appears only if its data exists.
- Plans: `buy: true` only for flat fees that go to the cart. Otherwise the plan button opens the (locked) sign-up.
- `docs.sections[].pages[]` hold real text from the brand's docs (title and 1-3 paragraphs, optional code block copied from the page).
- `projects` are real public repos, extensions, images or packages with their real description. Meta chips are language/licence as the source shows them. No star counts.

## Kinds
host, ci, docs, api, editor, platform. The kind only guides what data to collect (repos for hosts, downloads for editors, API reference pages for api).
