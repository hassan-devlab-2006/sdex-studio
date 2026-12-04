# Devtools generator: pages, flows, LOCKED parts

Pages (every route is linked from the nav, footer or a button): home, features, products (department tabs), item-N (one per product), pricing, docs, projects, proj-N, download and dl-done (only when the brand has downloads), contact (when the brand has a contact block), about, cart, checkout, login, signup, done.

Flows
- Nav and footer links open the pages. Logo returns home. Cart badge appears after the first add.
- Home sections follow `home.order`: product cards, feature rows with the brand's own images, plans, projects, closing band. Every card opens its item page.
- Products: department tabs switch the grid. Cards are equal height with the buttons on one line. Priced items show Add to cart (cartAdd) plus Details, others show one button. Item page: photo (whole picture, not cropped), price, description, wrapping spec rows, Add to cart / View cart or sign-up, related items.
- Cart: quantities, total, empty state, Checkout. Pay clears the cart and opens the done page.
- Pricing: plan cards of one width; CTA and feature list start at the same height in every card.
- Docs: sidebar with live search filter, active page highlight, article with Next link.
- Projects: live search filter, project page with toggle buttons (for example Star to Starred) set per project.
- Download: platform tabs, download button opens a confirmation page.
- Contact form: typed fields, submit opens the done page.

LOCKED (display only, enable-here markers are the node names in the editor):
- "LOCKED Payment form (enable payment here)" on /checkout. Fields accept typing, the Pay button only clears the cart and shows the done page. No payment is taken.
- "LOCKED Sign-in form (enable auth here)" and "LOCKED Sign-up form (enable auth here)". Fields accept typing, the button returns home.
Nothing else is locked.

Files: families/devtools/{family.json, schema.ts, gen.ts, brand.schema.json, brief.md, NOTE.md}, scripts/devtools-click-test.mjs, scripts/devtools-cache.py, src/brands/devtools/*.json.

Click test: `node scripts/devtools-click-test.mjs <port> <outDir> <label>` against an exported build (`npx tsx scripts/export-fam.ts devtools <id> /tmp/x`, copy public/brandlogos and public/brandimg into /tmp/x/public, npm install, next build, next start). It discovers every route, clicks every visible control on every route (four pages in parallel), types into inputs, and reports counts. A control passes when the URL, text, DOM or an input value changes. A link that points to the page you are already on is counted separately as a self-link, not as a dead control.
