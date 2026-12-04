# Brief: booking family (travel, hotels and real estate)

One brand is one JSON file: `brands/<id>.json`. The generator `gen.ts` turns it into a ten page
interface: home, results, detail, book, done, offers, places, account, help, about.

## Hard rules

- Real, well-known companies only. Never invent brands, hotels, rooms, routes, listings, prices,
  addresses, phone numbers, logos, photos or URLs.
- **Screen the brand before you write a word of data.** Check all three, in this order:
  1. `https://<site>/robots.txt` returns 200 and its `User-agent: *` group does not contain `Disallow: /`.
     A whole-site disallow for every agent means the brand is replaced.
  2. One real product page returns 200 with real content (not 403, 401, 202 or a captcha page).
  3. One real photo from the site's image host returns 200 with `content-type: image/*`.
  A technical block (403, 401, captcha, 202 challenge) replaces the brand with another well-known
  brand in the same domain. Never work around a block, never use a proxy, never solve a captcha.
  A partial `Disallow` only means: do not crawl those paths, use other public pages.
- Verification wording lives in the data (`note`, `assets`), never on the page. Visible text must
  never say approximate, verified, typical, placeholder or "see the official site".
- No emoji. Missing images fall back to a monogram tile built by the generator.
- One company appears once in the whole library. Check the other family folders before you pick.
- Every price you write must be a price you saw, with the page in `assets.sources`. No price seen:
  `"price": ""` and `"v": false`. The generator then shows "Rates at the next step" and the card
  still works, because the detail page is the real next step.
- `verified`: `yes` = every listing, unit and price came from a listed source. `partial` = some.
  `no` = the brand is real, the products are generic. `partial` is normal and honest.
- `v` per listing, unit and extra is true only when its name and price were seen.

## Fields

| field | notes |
| --- | --- |
| `id` | lowercase letters, digits, underscore. File name is `<id>.json`. |
| `kind` | `hotel`, `flight`, `stay` (holiday rental) or `property` (real estate). Drives the copy you write, not the layout. |
| `theme` | 11 real hex colours from the brand (site CSS, simple-icons), `radius`, `font`, `caps`, `variant`. |
| `font` | A CSS stack of single-word families, e.g. `Helvetica, Arial, sans-serif`. Quoted multi-word families lose their quotes when the export builds Tailwind classes, so keep the stack to single words and note the real webfont in `assets.sources`. |
| `logo` | `text` always; `image` after caching to `/brandlogos/<id>.<ext>`. |
| `nav` | Real page names from the brand's own navigation, each pointing at one of the ten routes. |
| `promo` | The brand's own promise if you saw one ("Book direct for the best rates"), otherwise leave it out. |
| `hero` | `eyebrow`, `headline`, `sub`, `cta`, `cta2`. Copy must come from the brand's own pages: a heading, a tagline, a sentence you read. Do not write marketing claims of your own. |
| `search` | `title`, one to four `fields` (`label`, `placeholder`, `bind`), `places`, `nights`, `guests` chips, `cta`. `bind` is a plain key such as `dest` or `checkin`. |
| `filters` | Two to four real filter names from the brand's results page. `flag` is a short key. |
| `listings` | The results page: 1 to 8 items. `lacks` lists the flags this item does not have, so the filter really hides it. `rating` and `reviews` only when you saw them. |
| `units` | Rooms, fare bundles or viewing slots: `name`, `desc`, `feats`, `price`. |
| `extras` | Priced add-ons that go into the basket (breakfast, parking, bags). An extra without a price renders as a link to the offers page instead of an add button. |
| `book` | Form title, `arrivals` (`HH:MM`), two to six `fields`, and the `note` under the total. |
| `offers`, `places`, `help`, `about`, `account` | Real offers, the hotel/property directory, real facts as questions and answers, the brand story, and the locked sign-in page. |
| `assets` | `sources` (what + https url for every fact and price) and `missing` (what you could not get). |

## Rules the check enforces

`npx tsx src/factory/families/booking/check.ts`

- Every file validates against `brand.schema.json`.
- No duplicate id or brand name, file name matches id.
- Every `lacks` flag is used by a filter; every place id has a listing; every `go` is a real route.
- No hedging word and no emoji in any rendered text.

## Images

Put the https URL of an image you actually loaded into the JSON, then:

```
node src/factory/families/booking/cache-images.mjs src/factory/families/booking/brands/<id>.json
```

It downloads to `public/brandlogos/<id>.<ext>` and `public/brandimg/<id>/…`, downscales photos to
900px wide, and rewrites the JSON to the local path. A `FAIL` line means the image stays remote:
drop it and add it to `assets.missing`. Never hotlink.

## Screen list (booking, tested 2026-12-01)

Allowed: robots `User-agent: *` open, a product page 200, a real photo 200 `image/*`.

| brand | robots | product page | photo | verdict |
| --- | --- | --- | --- | --- |
| premierinn.com | 200, no `*` disallow / | 200 | 200 `image/jpeg` | allowed |
| citizenm.com | 200, open | 200 | 200 `image/png` | allowed |
| motel-one.com | 200, open | 200 | 200 `image/webp` | allowed |
| barcelo.com | 200, open | 200 | 200 `image/png` | allowed |
| tui.com | 200, open | 200 | 200 `image/jpeg` | allowed |
| hostelworld.com | 200, open | 200 | 200 `image/jpeg` | allowed |
| rightmove.co.uk | 200, open | 200 | 200 `image/png` | allowed |
| knightfrank.com | 200, open | 200 | 200 `image/webp` | allowed |
| trainline.com | 200, open | 200 | 200 `image/jpeg` | allowed |
| marriott.com | 200, `*` disallow / | 403 | 404 | blocked, replaced |
| expedia.com | 200, `*` disallow / | 429 | 403 | blocked, replaced |
| savills.com | 200, `*` disallow / | 200 | 200 | blocked by robots, replaced |
| ihg.com | 403 | 403 | 403 | blocked, replaced |
| nh-hotels.com | 403 | 403 | – | blocked, replaced |
| zoopla.co.uk | 403 | 403 | 404 | blocked, replaced |
| getyourguide.com | 403 | 403 | – | blocked, replaced |
| hilton.com | 200 | 403 | 404 | blocked, replaced |
| easyjet.com | 200 | 403 | 404 | blocked, replaced |
| zillow.com | 200 | 403 | 404 | blocked, replaced |
| idealista.com | 200 | 403 | – | blocked, replaced |
| immobilienscout24.de | 200 | 401 | – | blocked, replaced |
| booking.com | 200 | 202 challenge | 401 | blocked, replaced |
| airbnb.com | 200 | 410 | 404 | blocked, replaced |
| sothebysrealty.com | 202 | 202 | – | blocked, replaced |

## Deliver

One zip of `families/booking/` plus `public/brandlogos` and `public/brandimg` for the sample, the
check output, and the click-test output. Do not deploy.
