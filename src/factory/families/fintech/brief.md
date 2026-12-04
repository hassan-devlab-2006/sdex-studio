# Brief: fintech family (banks and payments)

You own ONE family folder: `src/factory/families/fintech/`. Add one JSON file per brand in
`brands/<id>.json` (id = lowercase letters, digits, underscore). Never edit shared files
(`src/lib`, `src/components`, `src/factory/*.ts`, `scripts/factory-*`, another family).

The generator turns one brand JSON into 15 pages: the company's marketing site plus a working
version of its app. It is one generator for wallets, banks, card issuers and payment companies.

## Hard rules

- Every brand is a real, verifiable company. Never invent brands, products, prices, fees, statistics,
  slogans or URLs. If you did not see a number on a source, leave the field empty or drop the line.
- `verified`: `yes` = every product and price was seen on a listed source, `partial` = some,
  `no` = the brand is real but the products are generic. Per product, `v: true` only when you saw its
  name and price. Per fee row, `v: true` only when you saw the value.
- `assets.sources` lists what you read and where. It is data only: it never renders.
- Visible text must never say demo, sample, simulated, approximate, unverified, typical, estimate or
  placeholder. If a value is uncertain, leave it out instead of softening the wording. No disclaimer
  line anywhere on the page.
- Balances, transactions, payees and bills are values in the brand JSON. They are never presented as a
  real customer's account and never labelled on screen (see the visual rules below).
- Colours: the brand's real palette (their design/brand page or site CSS). Do not guess.
- A brand appears once in the whole library. If the site blocks all agents (403/captcha on the pages we
  need, or a whole-site `Disallow: /` for `*`), the brand is out and another one replaces it. A partial
  robots disallow only means: skip those paths.

## Screen the brand before writing any data

One real request per site, before you write the JSON:

1. `robots.txt`: is there a `User-agent: *` block with `Disallow: /`? Then the brand is out.
2. One product or pricing page with a normal user agent: 200 and HTML? A 403 or a captcha is out.
3. One image from the site's own CDN: 200 and `image/*`? If images are blocked, there are no photos,
   so the brand goes to the back of the list.

Screened so far (1 December 2026, one request each):

- **Allowed**: wise.com (pricing 200, card page 200, images 200), monzo.com (200, contentful images 200),
  n26.com (pricing 301 -> /en-eu/plans 200), nubank.com.br (200, datocms images 200),
  cash.app (home 200, squarecdn images 200), stripe.com (200, stripecdn 200), klarna.com (200, images 200),
  starlingbank.com (200, images 200), fawry.com (200, images 200).
- **Blocked**: revolut.com (plans page 403), chime.com (robots 403, page 403),
  paypal.com (fees page 403). These do not enter the library.
- simple-icons.org returns 403 to us: take the logo from the company's own site instead
  (`/public-resources/assets/logos/...`, a press page, or Wikimedia Commons).

## Fields

See `schema.ts` (types) and `brand.schema.json` (ajv). The shape in short:

- `kind`: `wallet` | `bank` | `card` | `payments`. `bank` may add `branches`.
- `theme`: 11 site colours + 5 optional app colours, `cardArt` gradient, `radius`, `font`
  (`sans` | `grotesk` | `serif` | `mono`), `caps`, `variant` (`split` | `center` | `dark`).
  Omit the app colours to derive them from the site ones.
- `hero`: headline, sub, two CTAs, optional eyebrow and up to four proof points.
- `products` (1-6): name, tagline, blurb, price (`Free`, `7 GBP`, or `""` when you saw none), features.
- `cards` (1-4): name, network, blurb, fee, features, optional image of the real card.
- `fees` (groups): label, value, optional note. This is the pricing page: only real published values.
- `app`: account data: balances, 4-14 transactions, payees, bills, card last4/expiry, limits.
- `security`, `faq`, `stats`, `about`, `support`, `assets`.

## Visual rules

Every brand is built completely from its own material. Nothing visible is shared between brands.

- Every photo is the brand's own, from its own site, cached under its own id. A photo is never used for
  two brands and never borrowed from a stock library.
- No placeholder or fallback visual: no letter tiles, no monograms, no icon-in-a-box, no empty
  decorative boxes, no shared image. A block without a brand photo is dropped.
- A brand with no photos of its own, or with any gap in its items, prices or parts, is removed and
  replaced by another real company in the same family that has all of it.

## Images: path convention

Never hotlink. Put the real https URL in the JSON, then run:

```
node src/factory/families/fintech/cache-images.mjs src/factory/families/fintech/brands/<id>.json
```

It downloads into our own folders and rewrites the JSON:
logo -> `/brandlogos/<id>.<ext>`, hero -> `/brandimg/<id>/hero.<ext>`, card -> `/brandimg/<id>/card.<ext>`.
A failed download: drop that image, add it to `assets.missing`. No bypass tools.

## Check and test

```
node src/factory/families/fintech/validate.mjs src/factory/families/fintech/brands/<id>.json
npx tsx src/factory/families/fintech/export.ts src/factory/families/fintech/brands/<id>.json /tmp/export-<id>
cd /tmp/export-<id> && npm install && npx next build && npx next start -p 3310 &
node src/factory/families/fintech/click-test.mjs 3310 /tmp/shots-<id>
```

`validate.mjs` checks the schema, duplicate names, `v` consistency, hedging words in visible text and
image paths. `click-test.mjs` clicks through every flow in the clean export (36 checks).
