# AI products family

AI assistants, chatbots, models and AI coding/agent tools. One brand JSON becomes a
multi-page site plus a working in-browser product: marketing pages, the assistant or
agent product itself with conversations, live feeds, search, plans and a sign-in.
Structure copied from the chat family; the generator already supports the assistant
and agent modes used here.

## Files
- `schema.ts` — ChatBrand type (domain "ai-products") and the honesty model (verified / v flags).
- `gen.ts` — `chatSite(brand)` builds the AST; `validateChatBrand(brand)` checks a JSON.
- `brand.schema.json` — JSON Schema for brand files.
- `samples/` — one JSON per brand.
- `export-sample.ts` — validates a sample and exports a standalone Next app to `.export-<id>/`.
- `render-check.mjs` — screenshots the routes of the brand's mode and checks broken/duplicate images, contrast, clipped text and hedging words.
- `build-brand.sh` — export + build + serve + render-check in one step (run from repo root).
- `REFERENCES.md` — AI brands that already exist in the shared library (composer.ts). This family lists them together by reference; they are never duplicated here.

## Modes
- `assistant` — AI assistant/chatbot: pages home (composer + prompt chips), chat (conversation switcher), explore (library), plans, safety, login.
- `agent` — agent/coding platform: pages home (agent cards), builder (form + tool toggles + model select + test run), runs, plans, safety, login.

## Rules (same as chat family)
- Real brands only, real companies with real sites. Every fact (prices, features, copy, counts) must be seen on a source listed in `assets.sources`. `v: true` only for items actually seen.
- All copy real and verbatim from the brand's own site. Conversation lines come from the brand's own site, screenshots or news. Never invent lines or pairings.
- No hedging wording in visible text (no sample/demo/approximate/simulated/mock/placeholder/template). `clean()` drops hedged data strings.
- No emoji decoration in visible text; real emoji inside a brand's own quoted content only when it renders cleanly (headless Chrome turns some glyphs into tofu; strip or swap those and flag it in the report).
- Every image is the brand's own, taken from its own site, at least 720px on the long side, cached under /brandimg/<brand>/ and referenced by local path. No stock, no reuse between brands, no letter tiles or face stand-ins. Logos at /brandlogos/<brand>.svg.
- A brand with gaps (no usable imagery or copy) is replaced, never padded.
- One company appears once in the whole library: never build a brand already present in composer.ts, brands.ts, other families or this family (see REFERENCES.md).

## Brand screening (required before adding a brand)
One real request to the candidate's product pages AND its image CDN with the bot UA
(`Mozilla/5.0 (compatible; InstinctBot/1.0; +https://instinct.so/bot)`). No 403/captcha/JS-only
walls, images downloadable and at least 720px. Failing brands are skipped and reported
with the reason.

Screened 2026-12-01 (bot UA, from chat family brief, re-verify before relying):
- BLOCKED: poe.com, character.ai (hard 403 on homepage), kimi.ai (JS-only, image CDN not confirmable)
- ALLOWED: you.com

## Multi-brand build
- `sh src/factory/families/ai-products/build-brand.sh <id> <port>` from the repo root.
- render-check screenshots land at /downloads/<id>-{home,chat,explore,builder,runs,plans,safety,login}.png.
- `npx tsc --noEmit` must stay clean.
