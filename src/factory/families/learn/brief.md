# Brief: learn family (education, SaaS, hosting, gym, marketing)

You own one folder: `src/brands-learn/`. Add one JSON file per brand: `<id>.json` (lowercase letters,
digits, underscore). `id` is the brand slug, e.g. `udacity.json`. Never edit `src/factory/`,
`src/lib/`, `src/components/`, `scripts/factory-*` or another family's folder. If the generator is missing
something, report it to main instead of patching it.

## Before a brand goes in: screen it

A company appears **once in the whole library**. Check `src/brands/*/` and `src/brands-learn/` for the name
and the domain first. Then run the screen:

```
python3 src/factory/families/learn/screen-brands.py <kind>
```

It makes one real request per site for `robots.txt`, one to the product or pricing page, and one to an image
on the brand's own CDN, and prints ALLOWED or BLOCKED. Add candidates to `CANDIDATES` in that file.
The current results are in `brands-allowed.md`. Work only from the allowed list.

- Whole-site robots disallow for every agent, a 403, or a captcha/challenge page: the brand is out. Replace it
  with another well-known brand that passes.
- Partial robots disallows: keep the brand and skip those paths. Codecademy, for example, disallows
  `/courses/`, so its data comes from `/catalog` and `/pricing` only.
- Prefer brands whose product pages and image CDN both answer cleanly, so items end up with real images.

## Hard rules

- Real, well-known companies only. Never invent a course, a plan, a price, a spec, a class, a client, a
  quote, a URL or a person.
- `verified`: `yes` = every item and plan is `v: true`; `partial` = some; `no` = brand is real but nothing was
  read from a source.
- `v` per item and per plan is true **only** when you saw the name and its listed details on a source:
  the price when the brand sells that thing on its own, otherwise the duration, format or specs.
- Never write a price you did not see. An item the brand does not sell separately gets `"price": ""`, and the
  page shows "Included".
- Visible text never hedges. No "approx", "typical", "estimate", "placeholder", "unverified". Provenance lives
  in `note`, `assets.sources` and `assets.missing`, which are data and are never rendered.
- No emoji in visible text. Missing images fall back to a clean colour tile with a monogram or an icon.
- Respect robots.txt. No bot-circumvention tools.

## Per kind

**education**: `items` are courses, skill paths and career paths. `kind` is the format tab ("Career path",
"Skill path", "Free course"). `meta` is the real duration and size ("51 courses · 150 hours"). `plans` are the
subscription tiers with real prices and billing periods. `matrix` is the plan comparison, one row per feature,
one column per plan. `groups` lists the formats. Brand needs: plans, matrix, at least 6 items.

**saas**: `items` are product modules or use cases with real names; `plans` are the pricing tiers, and
`billing` gives the annual/monthly labels when the site has a switch. `features` are the product's real
capabilities. `docs` is a short quickstart in prose; `code` only if you read the exact command on a source.

**hosting**: `items` are the machine sizes, `kind` is the size family tab ("Basic", "CPU-Optimized", …),
`meta` carries the real specs, `price` the published monthly price. `regions` is the datacenter table with
the real slugs. `plans` is usually empty. Brand needs: regions, at least 6 sizes.

**gym**: `schedule` is the real class timetable, one entry per day, with coach, spots and the drop-in price
when the site publishes one. `plans` are the memberships. `locations` are the real clubs with address and
opening hours. `items` can carry class formats or programmes.

**marketing**: `items` are case studies or named projects, `kind` is the discipline tab. `features` are the
service lines. There is no pricing page; `plans` stays empty and the contact form is the call to action.

## Images and colours

- Logo: `node scripts/factory-logo.mjs "<Brand>"`. It returns a simple-icons SVG (CC0, official colour) or a
  Wikimedia file. Decode the data URI to `public/brandlogos/<id>.svg` and point `logo.image` at
  `/brandlogos/<id>.svg`. Check the mark really is that brand. If there is none, leave `logo.image` out and
  list "logo" in `assets.missing`.
- Photos and card art: only an image URL you actually loaded from a page listed in `assets.sources`. Put the
  https URL in the JSON, then run `python3 src/factory/families/learn/cache-learn.py <id>`. It downloads to
  `public/brandimg/<id>/…`, sniffs the real file type, rewrites the JSON to `/brandimg/...` and prints FAIL for
  anything it could not fetch. A FAIL means drop the image and add it to `assets.missing`.
- Colours: the brand's real colours. `accent` is the simple-icons hex or a colour read from the site's own CSS
  or markup. Neutrals (bg, ink, mute, line, card) may be near-white, near-black and greys.

## Shape

See `src/brands-learn/udacity.json` and `digitalocean.json`, and `schema.ts` for the types. Every field in
`brand.schema.json` is required except `promo`, `proof`, `billing`, `matrix`, `testimonials`, `regions`,
`schedule`, `docs`, `locations`. `groups` must contain exactly the `kind` values used by `items`.

## Checks you run

```
npx tsx src/factory/families/learn/validate-learn.ts          # schema, groups, verified/v, prices, images, text, duplicates
npx tsx src/factory/families/learn/export-learn.ts <id> /tmp/learn-export/<id>
cd /tmp/learn-export/<id> && npm install && npx tsc --noEmit && npx next build
node src/factory/families/learn/click-test.mjs <port> <kind>
```

Run the validator after every few brands. The export and click test need the full app, so run them for a
sample brand before you hand in a batch.

## Hand in

A zip of your `src/brands-learn/` folder, the `public/brandlogos` and `public/brandimg` files you added, and
the validator output. Counts: brands, verified yes/partial/no, items verified vs total, brands with a logo,
brands with images, and what you could not fetch. Do not deploy.
