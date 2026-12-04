# Brief: social family (social networks and social apps)

You own ONE folder: `src/factory/families/social/brands/`. Add one JSON file per brand:
`<id>.json` (id = lowercase letters, digits, underscore). Target about 20 brands.

Never edit anything outside this family folder (`gen.ts`, `schema.ts`, `brand.schema.json`,
`scripts/*`, shared files under `src/lib`, `src/factory`, `src/components`). If the generator
lacks something you need, report it to main. Do not patch it.

## Hard rules

- Every brand is a real, verifiable company with a real social product. Never invent brands,
  app names, labels, colours, logos or URLs.
- Screen the brand before you write it. One real request to the site and to its image CDN.
  A site that blocks all bots (hard 403, captcha, or `Disallow: /` for `User-agent: *`) is
  replaced with another real brand. A partial robots rule only means you skip those paths.
- `verified`: `yes` = every label, colour and the logo were seen on a listed source;
  `partial` = most were; `no` = the brand is real but the labels are generic. `partial` is normal.
- Every label in `labels` must be a string you actually saw on the product (its web app, its
  help pages, its open-source strings or its marketing site). Do not translate or invent
  product words: if the app calls it "Chat", write "Chat", not "Messages".
- `note` explains, in one or two sentences, what was verified and from where. It is data only,
  never rendered.
- Visible text never says approximate, unverified, sample, demo, template, simulated or placeholder.
  The app speaks in the product's own voice.
- Every post, handle, count, tag, title, label and trend is real copy read from the brand's own public
  pages, listed in `assets.sources`. Nothing is written or invented. Where a real value does not exist,
  leave the field empty; the generator drops the line.
- Colours: use the brand's real colours (simple-icons hex, or the colour seen in the site CSS).
  Do not guess. `accent` is the product's primary action colour; `accentFg` is the text colour
  on it. `heroBg`/`heroInk` are used by the sign-in screen.
- No emoji anywhere in the data.
- Logos: run `node scripts/factory-logo.mjs "<Brand>"`. It tries simple-icons (CC0, official
  colour) then Wikimedia Commons. Check the file really is that brand. If there is none, leave
  `logo.image` out, keep `logo.text`, and add "logo" to `assets.missing`.
- Photos: only the brand's own, published on its own public pages and served from its own CDN (a
  user's post photo on the brand's site counts). Load the URL (HTTP 200, image type) first. No photo may
  appear twice in the library. No stock, letter tile, gradient tile or shared image: a missing image
  drops the block, or the generator draws a plain text-free neutral tile. A brand with no photos of its
  own or with any gap is removed and replaced by another real company in the same domain.
- Images are cached by `python3 scripts/factory-cache.py` into `public/brandlogos/<id>.<ext>`
  and `public/brandimg/<id>/…`, and the JSON is rewritten to `/brandlogos/…` and `/brandimg/…`.
  A real technical block removes the brand: replace it with another real one.

## Choosing the layout

`layout` picks the shell. Choose the one the product actually uses, not the one that looks nicer:

| layout | use for | real examples of the shape |
| --- | --- | --- |
| `feed` | microblog and status apps: left rail, feed, trends rail, profile tabs | Mastodon (in this library), X, Threads |
| `photo` | visual feeds: top bar, stories row, big photo cards, 3-column grid profile | Instagram, VSCO |
| `blog` | blog networks: left nav, post cards with tags and notes, Explore tabs, staff blog | Tumblr |
| `forum` | communities and threads: top bar, community rail, vote column, nested replies | Reddit, Lemmy, Hacker News |
| `professional` | work networks: top bar, profile card, feed, news rail, jobs and network screens | LinkedIn, Xing |

`nav` lists the screens the brand really has, in the product's own order. Only these keys exist:
`home, explore, notifications, messages, profile, settings, bookmarks, feeds, lists, network, jobs`.
Each one becomes a real page; a key the layout does not render is a broken link, so:

- `feed`: `home, explore, notifications, messages, feeds, lists, bookmarks, settings, profile`
- `photo`: `home, explore, notifications, messages, profile, settings`
- `forum`: `home, explore, notifications, messages, profile, settings` (communities come from the rail)
- `professional`: `home, network, jobs, explore, notifications, messages, profile, settings`

`profileTabs` are the tabs the profile really shows (3 to 6). Tab 1 shows posts, tab 2 replies,
tab 3 the media grid, tab 4 the same posts reversed, the rest a short empty state. Order them the
way the product does.

## JSON shape

See `brands/tumblr.json` (blog) and `brands/mastodon.json` (feed) as models, `schema.ts` for the types and `brand.schema.json` for
validation. Required: id, family (`social`), layout, name, country, site, blurb, verified, note,
theme (11 hex + radius + font + variant), logo, hero, labels, nav, posts, thread, profile,
notifications, chats, conversation, trends, feeds, lists, suggestions, communities, jobs, about,
assets.

- `theme.variant` is `light` or `dark`. Use `dark` only when the product's default is dark.
- `theme.font` is `sans`, `serif` or `mono`. Products that use a proprietary face get the closest
  of the three; note it in `note`.
- Counts (`likes`, `replies`, `reposts`, `votes`, `followers`, `members`) are display strings
  exactly as the template shows them: `"184"`, `"1,284"`, `"12.4k"`. A like adds one to a plain
  number, so keep plain numbers for posts where the toggle should count up.
- `homeTabs` are the two feed tabs the product shows (e.g. `["Following", "Discover"]`).

## Checks you run (from the project root, once: `npm install`)

```
npx tsx src/factory/families/social/scripts/check-sample.ts
```

It validates every JSON against `brand.schema.json` (ajv), checks the id matches the file name,
rejects duplicate ids and brand names, and generates each brand to confirm every `nav` entry has
a screen. It must end with `N/N brands OK`.

Then export and click-test the strongest sample (this needs the full app, so run it in the kit
folder, not in a bare domain folder):

```
npx tsx src/factory/families/social/scripts/export-sample.ts <id> /tmp/exp-social
cd /tmp/exp-social && npm install && npx next build && npx next start -p 3301
node scripts/factory-social-test.mjs 3301     # from the project root
```

## Deliver to main

One zip of `src/factory/families/social/` plus the check output and the click-test result.
Counts: brands, verified yes/partial/no, brands with a logo, brands with photos, and the list of
what could not be fetched. Do not deploy.
