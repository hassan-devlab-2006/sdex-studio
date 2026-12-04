# MEDIA family - what the generator renders

## Pages (music layout, e.g. Spotify)
- home: greeting, quick-pick grid, rails (horizontal shelves), promo card -> plans
- search: live input filters the catalog grid as you type
- title: album header (cover, artist, year, real meta line), full tracklist with durations, copyright line, save heart, play
- plans: real plan cards with verified prices and feature bullets, select state, feature grid
- account: profile + current plan, change plan, log out
- signin (LOCKED), checkout (LOCKED payment), done
- persistent player bar: now-playing cover/track/artist, play/pause toggle, scrubber, upgrade pill

## Pages (video layout, e.g. MUBI-class services)
- home: billboard hero for the featured title (Play / More info), rails of posters
- browse: full catalog by shelf; title: backdrop, synopsis, director/year/runtime, episodes for series
- player: big frame with play/pause toggle and progress bar; plans, account, search, signin (LOCKED), checkout (LOCKED), done

## Flows that work end to end (click-tested 17/17)
card -> album page; track -> now playing in the bar; play/pause toggle; live search filter;
plan select -> checkout shows the chosen plan and price -> done -> account reflects the plan; sign-in continue -> home.
Store mode adds a real cart: buy buttons (cartAdd with name/price/cover), cart badge, cart page with quantities and subtotal, place order clears the cart.

## LOCKED parts (enable-here)
- sign-in: node prop lock="signin" + gen.ts ENABLE-HERE comment.
- payment: checkout and cart footer carry lock="payment" + ENABLE-HERE comment.
- No lock wording renders on the page; no "demo"/"sample"/"approximate"/"simulated"/placeholder text anywhere.
- Missing images never render as letters or shared photos: the generator drops to a text-free neutral tile, and a brand with gaps is replaced, not padded.
Everything else is interactive; no dead links (44/44 resolve in the sample).

## Sample brand: Spotify
- 6 real albums (Daft Punk, Billie Eilish, Kendrick Lamar, Taylor Swift, Bad Bunny, The Weeknd), 88 tracks,
  tracklists and durations checked on open.spotify.com album pages, cross-checked against MusicBrainz.
- Plans verified on spotify.com/us/premium (2026-12-01): Individual $12.99/mo (after $0 x 3 months),
  Student $6.99 (after $0 x 1 mo), Duo $18.99, Family $21.99, with the real feature bullets.
- Covers fetched via Spotify's official oEmbed endpoint into /brandimg/spotify/; logo (Simple Icons, CC0) into /brandlogos/spotify.svg.

## 2026-12-01 fixes (second pass)
- Titles/artists/tracks now clip at a word boundary with an ellipsis everywhere they can overflow (rail cards, quick picks, sidebar library, player bar, track rows, episode rows, both layouts). The shared style map has no text-overflow key, so gen.ts clips with clip() and keeps nowrap+overflow as a CSS backstop. The click test matches clipped titles by prefix.
- Spotify landing template (ref_spotify, rendered by the shared src/lib/ast/templates/design2.ts): the split hero packed a fixed 540px copy column against fixed art circles with no wrap, so at narrow widths the circles overlapped the headline and clipped it. Fix in design2.ts (shared file, patched at the parent's request): hero row gets flexWrap wrap + 32px gap, and the copy column gets maxWidth 100%. Full-size layout is unchanged; at thumbnail scale the circles drop below the headline. The patched design2.ts is included in this zip under shared-patches/ for the integrator to apply. Verified by DOM overlap checks and screenshots at 1440px and 760px.

## 2026-12-01 third pass: emoji assets were missing in production too
- Where the circle images come from: kit2/composer emo() renders <img src="/emoji/<codepoints>.svg"> (Twemoji, CC-BY 4.0). The four Spotify hero circles are /emoji/1f3a4.svg (mic), /emoji/1f525.svg (fire), /emoji/1f33f.svg (herb), /emoji/1f3b8.svg (guitar), from the ref_spotify tiles in brands.ts.
- They did NOT exist anywhere: public/emoji/ was absent from the repo and scripts/factory-cache.py only caches /brandlogos and /brandimg from brand JSONs - nothing produces /emoji/*.svg. My earlier "the deployment caches them" was wrong.
- Fix: cached all 147 emoji referenced across the template sources (emo() calls + \u{...} data escapes) from the Twemoji CDN (cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/) into public/emoji/ (628 KB, every file verified 200 + valid svg). Included in this zip. Verified live: all hero circle images return 200 and render (0 broken images), screenshots regenerated.
