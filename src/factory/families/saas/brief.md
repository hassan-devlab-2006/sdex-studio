# Brief: saas family (project management, notes, CRM, email, design)

One JSON per brand in `src/brands/<domain>/<id>.json`; domains: productivity, crm, design. Validate with `brand.schema.json` (ajv). Rules:
- Real company only; each company once in the whole library (basecamp and trello already exist in the learn family: do not reuse).
- Every string comes from the brand's own pages (home, pricing, templates/integrations). No invented copy, no invented badges (`plans[].badge` only if the site shows it, in its word). `price` only if published; otherwise "".
- `categories` is the brand's own library (templates, integrations, apps). At least 4 items per category. Items carry the brand's own photo or none (no stock images; the card then shows text only).
- `v` true only for text you saw on a source in `assets.sources`. Verification wording lives in `note` only.
- Images: put https URLs, run `python3 scripts/factory-cache.py <domain>`; failed ones are dropped and listed in `assets.missing`. Do not use og images that carry baked headline text as hero.
- Respect robots.txt (skip disallowed paths); a site blocking all bots is replaced.
- `contact` is optional: omit it when the brand has no public contact/demo page; the page and links then disappear.
- Billing toggle only when `billing` and `plans[].priceYearly` exist.
