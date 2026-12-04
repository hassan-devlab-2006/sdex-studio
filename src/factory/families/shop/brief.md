# Brief: shop family (supermarkets, makeup/beauty, clothing, marketplaces, electronics, cars)

You write ONE brand JSON per real company (see `samples/jumia.json` as the model and `schema.ts` for types). The generator (`gen.ts`) turns it into a multi-page shop: home, shop (department tabs + live search), product detail, cart, checkout, account, about, done.

## Hard rules
- Every brand is a real, well-known company. Never invent brands, products, prices, discounts, ratings, specs, addresses, logos, URLs or facts.
- A product, price, discount, rating or spec is real only if you saw it on a source. Put that source in `assets.sources`. If you did not see a price, set `"price": ""` and `"v": false`; the page then shows "See store".
- `verified`: yes = every product and price seen on a listed source; partial = some; no = brand is real but products are generic. Be honest: partial is normal.
- `v` (per product) is true only for products whose name and price you saw.
- A company appears only once in the whole library. Check the other domains before adding.
- Screen the brand before adding: its product/category pages AND its image CDN must serve us (no 403/captcha, no whole-site robots disallow for every agent). A blocked brand is replaced by another well-known brand that passes. Partial robots disallows only mean skip those paths.
- Respect robots.txt. No bot-circumvention: use the named bot UA, never a browser UA to get past a block.
- Logos: prefer the brand's own asset (site SVG) or `node scripts/factory-logo.mjs "<Brand>"` (simple-icons then Wikimedia Commons). Check the file really is that brand. If none, leave `logo.image` out and add "logo" to `assets.missing`; the page shows the brand name as text.
- Photos: only use an image URL you actually loaded (HTTP 200, image content type) from a public page. Every photo must be the brand's own, from its own site, and never reused for another brand. Otherwise omit `image`; the template shows a text-free neutral tile (never a letter tile, icon-in-a-box, stock or shared visual). List "product photos" in `assets.missing`.
- Colours: use the brand's real colours (its own CSS or simple-icons hex). Do not guess. `deal` is the discount-badge colour, `stock` the success/in-stock colour.
- Visible text must never say approximate/unverified/typical/estimate/placeholder, and no visible disclaimer wording anywhere (no "sample", "demo", "simulated", "display only"). Verification wording lives only in `note` and `assets`.
- No emoji anywhere. Missing images drop the block or get a text-free neutral tile.
- A brand with no photos of its own, or with any data gap, is removed and replaced by another real company in the same domain that has everything: real items, real prices, own photos. Never pad the count and never invent data. No two brands may share anything visible.

## JSON shape
Required: id, domain, name, country, site (real https URL), blurb, currency (the prefix seen on prices, e.g. "EGP"), verified, note, theme (13 hex colours + radius, font sans|serif, caps, variant split|center|dark), logo.text, hero (headline, sub, cta, cta2), departments (title, optional icon id from src/lib/ast/icons.ts, products), checkout.cities, stores (name, address, detail; only real ones you saw), about (title, body), assets.sources, assets.missing.
Product fields: name, brand, price (as seen, e.g. "EGP 18,355.00"), oldPrice, discount ("-27%" as seen), rating ("4.5"), ratingCount ("62"), desc, image, specs ([key, value] rows from the product page), url (real product page), v.

## Images: path convention (kit v2)
- Never hotlink. Put the https URL in the JSON first, then cache into our own folders and rewrite the JSON:
  - logo: /brandlogos/<id>.<ext> (public/brandlogos/)
  - hero and product photos: /brandimg/<id>/<hero|NN-product-slug>.<ext> (public/brandimg/<id>/)
- Return the public/brandlogos and public/brandimg files together with the JSON (zip, under 20 MB; downscale photos to about 800 px wide).
- Failed downloads: drop that image, add it to assets.missing.

## What the generator renders (pages and flows)
- **home**: promo strip, hero (headline, sub, two CTAs, banner), department tiles (tap -> shop filtered to that department), top deals (real discount badges), about preview.
- **shop**: live search field (filters product cards as you type), department tabs, product cards (photo, brand, name, rating, price, old price, discount).
- **product**: detail panel per product (large photo, brand, name, rating, price block, real specs table, Add to cart, Buy now -> straight to checkout). Reached by tapping any card.
- **cart**: real cart runtime (line items with +/- quantity, subtotal, clear).
- **checkout**: contact + delivery form (working inputs, city chips), order total, place order -> done (clears cart).
- **account**: sign-in form fields.
- **about**: about text plus real contact/location rows.
- **done**: order confirmation.

## LOCKED (enable-here markers rendered in the page, no disclaimer wording)
- **Payment** (checkout): "Payment is locked. Enable here: connect a payment provider ..."
- **Sign-in** (account): "Sign-in is locked. Enable here: connect an auth provider ..."
Everything else must do something real. No dead buttons.
