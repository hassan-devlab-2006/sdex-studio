# MEDIA family brief (streaming video and music)

One brand = one JSON file in `brands/media/<id>.json`, validated by `brand.schema.json` and rendered by `gen.ts` (`mediaSite(brand)`).

## Brand rule (applies before any data work)

A company appears once in the whole library. Screen every candidate first, one real request per site and one per image CDN:
- site hard-blocked for all agents (403/captcha on every page, or whole-site `Disallow: /` in robots.txt) -> drop it, replace with another well-known brand in the same lane.
- image CDN blocked -> drop it: the family renders real covers/posters, so photos must load.
- partial robots disallows mean skip those paths only.
Keep the allowed/blocked lists with the evidence (robots lines, HTTP codes) for the report.

## Fields

- `kind`: `music` (dark sidebar app: home, search, album page, plans, account, player bar) or `video` (top-nav site: billboard home, browse, title page, player, plans, account).
- `mode`: `subscribe` (plan cards -> checkout -> done) or `store` (real cart: buy buttons, cart page, cartClear on order).
- Every fact is real and checked on the brand's own site: plan names, prices (`price` is the number only), feature bullets, promo lines, track/episode names and durations, copyright lines. `verified` = date checked. `note` = one line saying what was verified where. Verification wording lives in the data, never on the page.
- `titles`: real albums/films/series. `meta` is the brand's own line ("13 songs, 1 hr 14 min"). `desc` stays empty when the brand shows no blurb. Tracks keep the brand's own order and durations; `v` per track when checked.
- `rails`: the brand's real shelf names (e.g. Spotify "Recently played"), refs are title ids.
- `theme`: real brand colours (hex), `variant: "dark"` for the dark app look.
- Images are cached, never hot-linked: covers/posters to `public/brandimg/<brand>/<slug>.jpg`, logos to `public/brandlogos/<brand>.svg` (scripts/factory-cache.py pattern). Every image gets an entry in `assets.sources` with the remote URL and local path. A brand with a missing image is replaced, not shipped; if a gap slips through, the generator drops the art to a text-free neutral tile (never a letter, never a shared photo). List gaps in `assets.missing`.
- No emoji anywhere. No invented URLs, prices, or copy.

## Checks before delivery

1. `npx tsc --noEmit`
2. `npx tsx src/factory/families/media/check.ts brands/media/<id>.json /tmp/media-export` (ajv + dead-link + cached-image check + clean export)
3. copy `public/brandimg` + `public/brandlogos` into the export, `npm install`, `npx next build` (must be clean)
4. `npx next start -p <port>` and `node src/factory/families/media/click-test.mjs <port> brands/media/<id>.json` (must pass 17/17)

## LOCKED (enable-here)

- Sign-in screen: prop `lock="signin"` + ENABLE-HERE comment in gen.ts.
- Payment: checkout (subscribe) and cart footer (store), prop `lock="payment"` + ENABLE-HERE comment.
- No lock wording is ever rendered on the page (no "demo"/"sample"/"display only" text anywhere).
Nothing else is locked: search, selection, play state, save/heart, plan choice, cart, navigation all work.
