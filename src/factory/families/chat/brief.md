# Chat family

Chat apps, AI assistants and agent platforms. One brand JSON becomes a multi-page
site plus a working in-browser chat product: marketing pages, the app itself with
channels/conversations, live message feeds, search, members, plans and a
display-only sign-in.

## Files
- `schema.ts` — ChatBrand type and the honesty model (verified / v flags).
- `gen.ts` — `chatSite(brand, strip?)` builds the AST; `validateChatBrand(brand)` checks a JSON.
- `brand.schema.json` — JSON Schema for brand files.
- `samples/discord.json` — sample brand (workspace mode).
- `export-sample.ts` — validates the sample and exports a standalone Next app to `.export/`.
- `click-test.mjs` — 24-check puppeteer click test against the exported app.

## Modes
- `workspace` — team/community chat (Discord, Slack-style): pages home, app, explore, plans, download, safety, login.
- `assistant` — AI assistant: pages home (composer + prompt chips), chat (conversation switcher), explore (library), plans, safety, login.
- `agent` — agent platform: pages home (agent cards), builder (form + tool toggles + model select + test run), runs, plans, safety, login.

## Rules (same spirit as food)
- Real brands only. Every fact (prices, features, copy, counts) must be seen on a
  source listed in `assets.sources`. `v: true` only for items actually seen.
  Channel messages and member names are the app's own users; they carry no brand claims.
- No hedging wording in visible text; `clean()` drops hedged data strings.
- No emoji in visible text; the shared icon set instead. No face stand-ins and no letter tiles: a member row is a presence dot plus name and role, a message row is author, time and text. Every image is the brand's own, taken from its own site and cached under /brandimg/<brand>/; a missing image drops the block or leaves a text-free neutral tile.
- Brand images are cached locally (`/brandlogos/<brand>.svg`, `/brandimg/<brand>/...`) and referenced by local path. Every image comes from the brand's own site; nothing is stock, shared between brands, or invented.
- `stripAssets=true` turns every image into a placeholder.

## Brand screening (required before adding a brand)
Screen before adding: for each candidate, one real request to its product pages AND
its image CDN with a named bot UA (`Mozilla/5.0 (compatible; InstinctBot/1.0; +https://instinct.so/bot)`).
No 403/captcha, no whole-site robots disallow. Partial robots disallows only exclude
those paths. Failing brands are replaced by another well-known non-duplicate brand.

Screened 2026-12-01 (bot UA; browser UA gave identical results):
- ALLOWED: discord.com, telegram.org, signal.org, wechat.com, line.me, viber.com,
  element.io, rocket.chat, zulip.com, mattermost.com, intercom.com, larksuite.com, you.com
- BLOCKED: webex.com, poe.com, character.ai (hard 403 on homepage), kimi.ai
  (JS-only, image CDN not confirmable)
- Excluded by the one-company rule before screening: WhatsApp, Messenger (Meta AI),
  Slack (brands.ts), Microsoft Teams (Copilot), Claude/ChatGPT/Gemini/Grok/Perplexity/
  Mistral/DeepSeek/Hugging Face (already in the library).

## Sample: Discord
Facts from discord.com on 2026-12-01: Nitro Basic $2.99/mo and Nitro $9.99/mo
(discord.com/nitro), homepage hero and feature copy, six discoverable servers with
real descriptions and member counts (discord.com/servers), download platforms,
Safety Center. Logo is Discord's own mark, cropped from the main logo SVG served by discord.com (cdn.prod.website-files.com), cached at /brandlogos/discord.svg.
Verified: partial (every Nitro perk string appears on /nitro; the tier split is simplified).

## Pages, flows, LOCKED parts
- Pages: see Modes above.
- Flows: channel/conversation switching (set/showIf), message composer with live feed
  and simulated reply (feed/chatInput/sendFeed), channel + community search
  (searchKey), members panel toggle, download platform tabs, join -> app, subscribe -> login.
- LOCKED: the sign-in form (`LOCKED Sign-in form` node) is display-only; fields are
  editable, the button just navigates. Payments, real backends and real messaging are
  out of scope.
