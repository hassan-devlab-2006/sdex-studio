# saas family: what the generator renders

`saasSite(brand)` (exported as `build`) returns one ForgeNode tree. Every text, image, colour and link is an editable node.

| route | page |
| --- | --- |
| home | nav (cart badge), hero (split or centred; no image = centred), bands in the brand's `sections` order |
| product | feature rows with the brand's own screenshots |
| pricing | optional monthly/yearly toggle, plan cards with aligned CTAs and lists, FAQ |
| templates | library: category tabs, equal-height cards, View + add button |
| item-N | one detail page per library item with related cards |
| added | the user's added items (cartList with +/-, empty state) |
| resources, about, contact | content pages (resources/contact only when data exists) |
| signup | plan chips, name/email/company, added items, locked payment, submit |
| signin | LOCKED sign-in |
| done | confirmation (signup or contact) |

Flows: pricing CTA sets `plan=i` and opens signup; add buttons use `cartAdd`, nav badge `cartCount`, signup submit `cartClear`; tabs/chips/toggles use `set`/`showIf`; FAQ rows use `toggle`.
Note: the exported app owns `/workspace`, so the list screen is `added`.

LOCKED (enable-here markers): sign-in (`enable="auth"` on the note in signin) and payment (marked block on signup). Nothing else is simulated.

Test: `node click-test.mjs <port> <brand.json> [routeRegex] [shotsDir]` against `next start` of an export (`npx tsx scripts/export-fam.ts saas <id> /tmp/exp`, copy public/brandlogos and public/brandimg, npm install, next build). It clicks every control on every screen and reports controls that change nothing.
