import { opsMarkdown } from "./server/opsDocs";
export const AGENT_DOCS = `# SDEX Studio: agent guide (REST + MCP)

SDEX Studio is a visual web UI editor. Every project is a JSON tree (AST) of nodes. The editor shows it live, and exports it as a real React + TypeScript + Tailwind project. You can build and edit projects over REST or MCP. Writes made over MCP reach a project that is open in the editor within about a second, with a "Live Agent" badge on the touched element. Writes made over REST update the stored project only: a project that is already open in the editor keeps the copy it loaded, so a REST write does not appear in an open preview until that project is reloaded. When the user has the project open, write over MCP; if you must use REST, tell them to reload the project to see the change.

## 0. How to build: compose from ready parts, make it your own, write no code
SDEX is not a fixed set of templates. It is a toolbox for assembling a template nobody else has: ready templates and blocks are raw material that you mix (parts from several templates), restyle (colors, fonts, corners, spacing) and rearrange, so the result belongs to this user alone. The number of possible results is effectively unlimited.
The goal is a NEW, original design that is not a copy of any template. You compose it from the platform's ready parts and then restyle it until it has its own look. You never write code: no scripts, no HTML, no hand-built node trees. Hand-authoring a node tree (replace_project or long add_node trees) or generating one with a program is NOT the way. Every change is a platform command.

Use the whole toolbox. Nothing here is optional:
1. start_platform {name, ...same options as build_platform}. ONE CALL from nothing to a built platform: it creates the project, builds the platform into it, and returns projectId, projectKey and the screens. No session and no key are needed for this first call. If you prefer two steps, create_project {name} returns projectId and projectKey, then build_platform builds into it. Both work with no prior project: the first MCP call may be start_platform, create_project or build_platform itself (REST POST /api/v1/projects {name} is the REST equivalent). Never hand-write a root tree to get started.
2. build_platform {name, tagline, description, accent, mode, palette, tone, look, hero, hero_style, hero_visual, features_layout, quotes_layout, font, radius, density, layout, features, stats, plans, testimonials, logos, projects}. One call composes 7 linked screens (home, pricing, signin, signup, dashboard, projects, settings). Industry bundles give non-SaaS products their own screens, sections and copy: industry:'restaurant' builds home, menu, gallery, about, contact and signin with dish grids, a photo gallery, hours and a reservation call to action; 'store' builds home, shop, about, contact and signin with product and category grids; 'devtool' builds home, pricing, docs, signin and signup with a code window, install steps and developer copy; 'saas' forces the app platform. Omit industry to infer it from the name and description. Pass images (real https image URLs) for the hero, gallery, dishes and products, and items ([{title, body, price}]) for dishes or products. Choose real, specific copy and a brand accent. look picks a ready bundle (editorial, studio, terminal, friendly, bold); every individual option overrides it: palette (midnight, graphite, forest, plum, ember, ocean, paper, cream, mint, blush, slate, mono - a full palette, not just an accent, and it implies dark or light), tone (plain|playful|formal|bold|editorial|technical - rewrites the default marketing copy; your own strings always win), hero (center|split), hero_style (glow|plain|left), hero_visual (window|none), features_layout (cards|rows|bento), quotes_layout (grid|feature), font (sans|grotesk|serif|mono|rounded|playfair|sora|outfit|manrope), radius (sharp|soft|round), density (compact|normal|airy), layout (section order, any of hero, logos, features, spotlight, stats, steps, statement, testimonials, pricing, faq, newsletter, cta). Leave options out and palette, sections, tone and type all vary with the product name. Build more than once with different choices to compare: two builds of the same product should differ in palette, section set, typography and copy tone, not just in section order.
3. list_templates + list_template_sections + add_template_section. The library holds about 250 real brand sites in every industry. Compose by taste, section by section: list_template_sections {templateId} shows one template's sections with node counts, then add_template_section {templateId, section: "hero"} pulls ONLY that section, tinted to your palette. Pull a hero from one template, a features section from a second, a pricing or footer idea from a third, then unify them - recolor {from, to, nodeId} (list_colors {nodeId} shows a section's colors first), set_font, set_radius, layout. use_template is NOT a design basis: it replaces the whole project with one brand's design, so its only legitimate use is loading a template as a parts donor - you then take sections out of it (or copy ideas from it), rebuild the page around YOUR composition, and never ship it as the design. Never ship one template as it is, never pick one template and only tweak it, and never let the result read as a known brand's site.
4. list_blocks + add_block. Ready sections (navbar, hero, split hero, features, spotlight, stats, testimonials, pricing, FAQ, call to action, footer, login card and small elements). Blocks you add are tinted with the project's palette, type and corners automatically.
5. Make it yours with commands: recolor (change any color everywhere, including the accent), set_font, set_radius, style_all (bulk restyle by type or name, for example Heading letter spacing, Card shadows), update_node (one node's copy, colors, sizes), replace_text (rename across every screen), duplicate_node, move_node, swap_nodes, reorder_node (rearrange sections and cards), remove_node, list_icons (valid icon names), rename_project.
6. render_preview {screen} after every round. Save the HTML, open or screenshot it, look at it, and judge: does it look like its own product? Check home, pricing, dashboard, signin and settings. If it looks generic, change the hero, the order of sections, the font, the radius, the palette or the imagery and preview again. Keep iterating until the design is clearly different from the starting parts.
7. export_code. A runnable Next.js app with a local backend (database), a checkout route and .env.example. The only step left for a person is pasting a real payment key (PAYMENT_SECRET_KEY) or API key into .env.local.
Safety nets: list_revisions and restore_revision undo any step. get_project shows the real tree and node count.
If a task seems to need code, there is a gap: do the closest platform command and tell the user which command is missing.
The same commands exist in the visual editor, so a person can open the project and continue by hand. Every editor action has a command (section 5).

## 1. Connect
- Base URL: the origin you are reading this on.
- Auth: one API key per project, format sdex_sk_..., sent as "Authorization: Bearer <key>". Only a hash is stored. The key is shown once, when it is created.
- Starting a NEW project: over MCP call create_project {name, ast?}. It returns projectId and projectKey (shown once). Then pass projectId and projectKey as extra arguments on add_node, update_node, remove_node, replace_project, get_project, rename_project and export_code to build it. The connected project is never touched, so never use replace_project on an existing project just to start fresh. Over REST use POST /api/v1/projects.
- ACCOUNT: every connection has one, whether its key starts sdex_sk_ (a project) or sdex_wk_ (a workspace). A project key made in the editor's Agents panel belongs to that person's account, so the account tools work with it: list_projects, list_trash, delete_project (to trash, never erased), restore_project, duplicate_project, share_project. A project you create while connected stays in the account. A key made with POST /api/v1/projects that no editor account adopted has an account of exactly one project, and list_projects says so. Every replace_project and remove_node saves the earlier version first: list_revisions and restore_revision bring it back. REST: POST /api/v1/workspaces, GET/POST /api/v1/workspaces/{id}/projects, DELETE or POST /api/v1/workspaces/{id}/projects/{pid} (trash / restore), GET .../trash. DELETE /api/v1/projects/{id} is also a soft delete.
- Where the key comes from: the user opens a project in the editor, opens the Connect an agent panel and presses Create API key. Or you create one yourself: POST /api/v1/projects with {"name": "...", "ast": <page tree>} (no auth needed). The reply has id, key and syncToken.
- Claude and ChatGPT connectors: use the Server URL <origin>/api/mcp. They sign in with OAuth 2.1 (discovery at /.well-known/oauth-protected-resource, dynamic client registration, PKCE). On the sign-in page paste the Connection code, which is <projectId>.<key>. Clients that cannot sign in may send the key as a Bearer header or as ?key=<key> (treat such a URL as a secret).
- Rate limit: 20 failed auths per minute per client, then HTTP 429.
- MCP URL: <origin>/api/mcp?project=<projectId> (Streamable HTTP, JSON-RPC 2.0, POST only; GET returns 405).
- Credentials: initialize, ping, notifications and tools/list need none, so a fresh client can always discover the tools. create_project, start_platform, build_platform and compose also run with no credentials (they create their own project and return its key). Every other tool needs an OAuth access token, the key as a Bearer header with ?project=, or ?key=, or a projectId+projectKey pair passed as arguments; without them the server answers 401 with a WWW-Authenticate discovery header.
- Handing the build over: every create/build reply carries previewUrl. It is a read-only link that renders the built site (all its screens, with a screen switcher) with no key, no sign-in and no cookie, so send it to the person who asked for the build. To get the project into the platform UI on their machine, they open Projects in the editor and paste the connectionCode (projectId.key, or workspaceId.key for an account connection) under "Open with a code": the project is fetched with that key, saved in their browser and opens in the editor.
- The tool list: call tools/list and treat its result as the source of truth. The server orders it so the path from nothing to a built project comes first: describe_capabilities, read_docs, list_components, create_project, start_platform, build_platform, compose, get_project, render_preview, export_code. If your client shows a shortened list, those ten are the ones you get. A client that connected before a tool existed keeps its old cached list until it reconnects or refreshes tools; if a tool the guide names is missing from tools/list, reconnect the connector and it appears.

## 2. Read this first: what is real
Call describe_capabilities (MCP) or GET /api/v1/capabilities. Real: visual editor, code export, REST/MCP, templates, 3D characters. Simulated or display-only: payments, prices in templates, sign-in screens, AI replies in template chat boxes, hosting. Never tell the user that a payment, login or AI reply happened.

## 3. The node model
A node is {id, type, name, props, style, children}.
- type is one of: Page, Section, Box, Row, Stack, Grid, Card, Text, Heading, Button, Badge, Input, Image, Icon, Character, Divider.
- The root is always one Page. Container types (Page, Section, Box, Row, Stack, Grid, Card) can have children. Leaf types (Text, Heading, Button, Badge, Input, Image, Icon, Character, Divider) cannot.
- props: string values. Text, Heading, Button, Badge use props.text. Heading also has props.level (h1..h6). Input uses props.placeholder. Image uses props.src and props.alt. Icon uses props.name. Links/navigation: props.href where the component supports it.
- style: string values with camelCase CSS-like keys: width, height, minHeight, display, flexDirection, alignItems, justifyContent, gap, padding, paddingX, paddingY, margin, background, color, fontSize, fontWeight, lineHeight, textAlign, borderRadius, borderWidth, borderColor, gridColumns, and so on. Use px, %, or hex colors (#rrggbb). Dangerous values (javascript: URLs, markup) are stripped.
- Limits: tree depth and node count are capped. Invalid trees are rejected with HTTP 400/422 and a list of issues. Fix them and retry.
- ids: you may omit id when adding a node, the server assigns one. Use the ids returned by get_project for later edits.
- Call list_components for default props and styles of every type. Start from those defaults.

## 4. REST endpoints (all JSON)
- GET /api/v1/capabilities. What is real or simulated.
- GET /api/v1/components. Element types with default props/styles.
- POST /api/v1/projects  {name}. Create a blank project. 201 with {id, key, syncToken}. No auth, no ast needed - a blank page root is generated for you. (An {name, ast} body stores an existing tree instead.)
- GET /api/v1/projects/{id}. Whole project. Bearer key. Add ?outline=1 for the compact id/type/name tree - much faster on big projects over slow connections.
- PUT /api/v1/projects/{id}  {ast}. Replace the whole tree.
- DELETE /api/v1/projects/{id}. Delete the project; the key dies with it.
- POST /api/v1/projects/{id}/nodes  {parentId?, index?, node}. Add a node (a full subtree is fine). Omit parentId for the page root.
- PATCH /api/v1/projects/{id}/nodes/{nodeId}  {name?, props?, style?}. Merge into the node.
- DELETE /api/v1/projects/{id}/nodes/{nodeId}. Remove a node and its subtree.
- POST /api/v1/projects/{id}/kit  {name, tagline?, description?, accent?, mode?, features?, stats?, plans?, testimonials?, logos?, projects?}. Replace the project with a complete 7-screen platform (same as MCP build_platform). Use it first.
- GET /api/v1/projects/{id}/preview?screen=home. Static HTML of one screen to open or screenshot. Use it after every meaningful change.
- POST /api/v1/projects/{id}/ops  {op, ...args}. Run an editor action. Every editor action is here: list_blocks, add_block, list_templates, use_template, list_template_sections, add_template_section, list_piece_kinds, list_pieces, add_piece, list_characters, add_character, list_fonts, list_icons, move_node, reorder_node, duplicate_node, swap_nodes, group_nodes, ungroup_node, recolor, replace_text, set_color, set_gradient, set_effect, set_chart_data, set_table_rows, get_theme, set_theme, set_font, set_radius, style_all, undo, redo. Each is explained in section 5.
- GET /api/v1/projects/{id}/activity. Log of agent writes.
- GET /api/v1/projects/{id}/export. {files:[{path, content}]} of a Next.js + Tailwind project (app/page.tsx and more).
Errors: 401 bad or missing key, 404 unknown project, 400/422 invalid tree (read the issues), 429 too many failed attempts.

## 5. MCP tools
- describe_capabilities. Call first.
- list_components. Element types and defaults.
- get_project. Full tree with ids.
- add_node {parentId?, index?, node}. node = {type, name, props, style, children}.
- update_node {nodeId, name?, props?, style?}. Merge, not replace.
- remove_node {nodeId}.
- replace_project {ast}. Replace the whole tree.
- export_code. React/TS/Tailwind files plus local backend, /api/checkout and .env.example. Use it last.
- read_docs. This document.
- create_project {name, ast?}. New project; returns projectId and projectKey. Use it to start.
- rename_project {name}. Sets the name shown in My projects. Use it once the product name is final.
- list_revisions / restore_revision {rev}. The undo: earlier versions are saved before big changes. Use when a change went wrong.
- build_platform {name, ...}. Builds a complete 7-screen platform in one call. Use it right after create_project.
- render_preview {screen?}. Static HTML of a screen so you can see it. Use after each change that matters.
- The account: list_projects, list_trash, delete_project {projectId}, restore_project {projectId}, duplicate_project {projectId, name?}, share_project {projectId, rotate?}. The person's Projects panel, with the same key.
- The parts library: list_piece_kinds, list_pieces {kind, query?, limit?, offset?}, add_piece {pieceId} or {kind, name}. 4,119 real pieces in 26 kinds, the same library the editor's Parts tab shows.
- Characters: list_characters, add_character {id}. Fonts: list_fonts, then set_font with an id or a CSS stack.
- Theme: get_theme, set_theme {canvas, surface, surfaceAlt, border, text, muted, accent, accentText, font, radius}. This is the theme panel: it re-bakes every style from the old tokens to the new ones.
- Images: upload_image {data (base64 or data: URL), mimeType}. Returns a URL to use as props.src. Grouping: group_nodes {nodeIds}, ungroup_node {nodeId}. Undo: undo, redo.
Editor actions as commands (each one: what it does. Use it: when):
${opsMarkdown()}

## 6. Characters (3D mascots)
A character is an ordinary node, so it can go inside any container of any project or template section: add_node with {type: "Character", name, props, style}. It animates in the editor and in the exported site. Edit a character only through its props. Keep size and layout in style (width, height).
Props (all strings):
- kind: human | bolt | blob | chibi | orb | catbot | cube | ghost | dotty | pinchy | bitpet | gizmo | fluff | bun. Non-human kinds use bodyColor (#hex) and glowColor, plus expr (expression).
- anim: idle wave dance walk run jump spin clap nod shake float wobble bounce flex sway kick hop bow cheer sleepy punch salute twirl moonwalk blink scan think typing glitch pulse shy dizzy hover wag boot peek none. speed: "0.25" to "3".
- Human outfit: top (tee long hoodie tank jacket sweater suit dress jersey vest polo robe) with topColor; bottom (jeans shorts skirt joggers cargo leggings bermuda none) with bottomColor; shoes (sneakers boots loafers hightops sandals none) with shoesColor; hat (none cap beanie crown wizard headband cowboy helmet chef party tophat beret bucket) with hatColor; glasses (none round square shades visor monocle); acc (none scarf backpack headphones cape necklace bowtie) with accColor; hairStyle (short long bun spiky curly bob mohawk ponytail bald) with hair (#hex); skin (#hex).
- Colors must be #hex. Unknown values fall back to defaults.
Example: {"type":"Character","name":"Nilo","props":{"kind":"human","anim":"wave","top":"hoodie","topColor":"#3d5bd9","hat":"beanie","glasses":"round","acc":"scarf"},"style":{"width":"300px","height":"400px"}}
Ready packs also exist in the editor (Characters rail button): dotty, pinchy, bitpet, gizmo, fluff, bun, each in sunrise, lagoon, grape, mint, formal, black-tie looks.

### 2D character set (static + animated, credited)
Image nodes whose src is /characters/<id>.svg (animated: bob and blink) or /characters/<id>.png (still). Ids: dots-yellow dots-blue dots-pink dots-green dots-cream clawd clawd-pink grok codex-blue codex-seedy codex-bsod jolly, and still-only plush-puff plush-mochi plush-tri plush-cloud plush-bunny plush-kit plush-drop plush-sprout plush-boo plush-pom plush-beanie plush-phones plush-bear.
Credits: Dots styles are inspired by OpenAI Dots (design belongs to OpenAI). Clawd styles by Anthropic (Claude). Codex pets by OpenAI Codex. Jolly by Meta Muse. Plush set is an SDEX Studio original. Keep the credit in the alt text.
Example: {"type":"Image","name":"Dots Blue","props":{"src":"/characters/dots-blue.svg","alt":"Dots Blue character"},"style":{"width":"200px","height":"200px","background":"transparent","borderWidth":"0px"}}

## 7. Theme and look
Projects have 8 theme colors: canvas, surface, surfaceAlt, border, text, muted, accent, accentText, plus font and radius. A person sets them in the Theme panel; an agent calls set_theme with the same tokens, which re-bakes every style the old tokens produced, so one call moves the whole design and keeps contrast. get_theme reads the tokens the project is on. recolor {from, to} is still there for a single stray hex, and set_color / set_gradient / set_effect for one element.

## 8. Icons
Icon nodes use props.name from the built-in SVG icon set (for example star, chart, lock, layers). Prefer Icon nodes over emoji, which render as empty boxes on many devices.

## 9b. Interactivity: make it work, not just look right
Props are plain strings set with add_node or update_node. The preview ("Try it" in the editor) runs them live. There are no separate action tools; this is the whole mechanism.
- Screens: put props.view on a top-level child of the Page, for example {"view":"home"}, {"view":"pricing"}, {"view":"dashboard|settings"} (the pipe shows a node on several screens). Only the nodes whose view matches the current screen are shown; nodes without view are always shown (use that for a shared navbar or sidebar). The first screen found is the start screen (or set props.view0 on the Page).
- Navigation: props.go on any Button, Text, Icon, Row, Card or Stack switches to that screen id on click. Example: a sidebar Row with {"go":"projects"}. Every nav item MUST point at a screen id that exists, and every screen needs a way back.
- Toggles and tabs: props.toggle="name" flips a flag on click. props.set="tab=billing" sets flags (several with ";": "tab=billing;menu=0"). props.showIf="tab=billing" shows a node only while the flag matches ("!menu" means the flag is off, "a=1&b=2" means both). Build tabs as Buttons with set plus Boxes with showIf. Build dropdowns, modals and accordions as a Box with showIf and a Button with toggle.
- Chat: give an Input props.chat="main" and a Stack props.feed="main" (the message list). Typing and pressing Enter, or clicking any node with props.sendFeed="main", adds the message to the list. Replies are simulated.
- Not available: saving data, accounts, real payments, calling APIs. Say so in your final message, section by section.
Multi-screen recipe: Page > [Navbar Row (no view, buttons with go), Section view="home", Section view="pricing", Section view="dashboard", Footer (no view)]. After writing, call get_project, list the screen ids you created, and tell the user which buttons navigate where.

## 9. Reference: node-level playbook (advanced)
Use this only to understand the node model or to adjust single nodes. To build a platform, follow section 0: build_platform, blocks, templates and commands, with no hand-written trees or code.

### Narrating is not building
Describing a design in chat builds nothing. A build exists only when a write tool (replace_project, add_node, update_node, ...) returned success. After your last write you MUST call get_project, read the node count, and report that exact number plus the section names to the user. If get_project does not show your tree, you have not built it: write it again. Never say "built" from memory of what you intended.
A "platform" means multiple screens, not one dashboard. Build every screen in the checklist below, and make the navigation labels match real screens.

### The rules (read twice)
1. Build ONLY with the 16 node types in section 3. Do not invent types, props, style keys, HTML, CSS classes, scripts, iframes, external libraries, or outside images. Unknown things are dropped or rejected.
2. One project is one tree under one Page. A "platform" is a set of screens. Build each screen as its own top-level Section inside the Page (Home, Pricing, Dashboard, Sign in, ...), in order, each preceded by a small Row nav strip that names it, OR create one project per screen with POST /api/v1/projects and tell the user their names. Say which you did.
3. Start with describe_capabilities, then list_components, then read this guide. Never guess a default: copy defaults from list_components and override only what you need.
4. Always give every node a short, meaningful name ("Hero", "Pricing card Pro", "Sidebar").
5. Real copy only. No lorem ipsum, no "Heading", no "Button". Write headlines, benefits, numbers, labels that fit the product. Use the user's product name.
6. Do not use emoji. Use Icon nodes (names in section 8). Do not link to outside sites or load outside images. For pictures use Image nodes with a gradient "background" and empty src, or a Character.
7. Payments, sign-in, and AI replies are simulated. Never claim they work. Say clearly in your final message which parts are not functional, so nobody is misled.
8. Build in chunks of one Section per add_node call (a full subtree is fine). After each chunk, call get_project and check the tree. At the end, check every container has children and every leaf has props.text, props.placeholder, props.name, or props.src as needed.
9. Fix validation errors by reading the issue path, then resend. Do not retry the same payload.
10. Finish by telling the user what you built, section by section, and what is simulated.

### Visual system (use it so everything looks like one product)
- Canvas: Page background #0a0a0d, text #f2f2f4. Surfaces: Card background #0e0e12 with borderColor #1f1f26 and borderWidth 1px, borderRadius 12px. Muted text #a9a9b4. One accent color for primary buttons and highlights (for example #7c9cff or #f2f2f4 with #0a0a0c text). Use the accent on at most one Button per Section.
- Spacing scale: 4, 8, 12, 16, 24, 32, 48, 80 px. Section padding 80px vertical, 24px horizontal for marketing screens, 24px for app screens. Gap 12 to 16px inside cards, 24px between cards.
- Type scale: hero Heading 56px/700 (level h1), section Heading 32px/650 (h2), card Heading 18px/600 (h3), body Text 15px lineHeight 1.6, small Text 12px muted. Center hero text with textAlign center and alignItems center on the container.
- Width: wrap section content in a Box or Stack with maxWidth 1120px and margin "0 auto" so wide screens do not stretch. Use width 100% on inner Rows and Grids.
- Radius 8px on controls, 12px on cards, 999px on Badges. Add boxShadow "0 8px 30px rgba(0,0,0,0.35)" only to the single most important Card.

### Layout patterns with our real node types
- Navbar: Row (justifyContent space-between, alignItems center, padding 16px 24px, borderBottomWidth 1px, borderColor #1f1f26) with: logo Row (Icon + Heading level h3 or Text bold), links Row (Text x4), and a Row of Buttons.
- Hero: Section (alignItems center, textAlign center, gap 20px, padding 96px 24px) with Badge, Heading h1, Text (maxWidth 640px), Row of two Buttons (primary + outline), then a Character or a framed Image under it.
- Feature grid: Grid with gridColumns "3" and gap 24px of Cards. Each Card: Icon (24px, accent color), Heading h3, Text.
- Stats band: Row of 4 Stacks, each a big Heading (36px) and a muted Text label.
- Pricing: Grid gridColumns "3". Each Card: Badge (plan), Heading (price, 40px), Text (per month), Divider, 5 Rows of Icon check + Text, Button. Highlight the middle plan with accent borderColor and boxShadow. Pricing is display only: no payment is taken, so say so in your final message.
- Testimonials: Grid gridColumns "3" of Cards: Text quote, Row of Character or Image + Stack(Heading h3, Text role).
- FAQ: Stack of Cards, each with Heading h3 (question) and Text (answer).
- Footer: Row space-between with Text and a Row of link Texts, borderTopWidth 1px.
- App shell (dashboard): Row (width 100%, minHeight 100vh-like 900px) with a Stack sidebar (width 240px, padding 16px, borderRightWidth 1px, background #0e0e12) and a Stack main (flex "1", padding 24px, gap 24px). Sidebar: logo Row, then Rows of Icon + Text per nav item (active one has a surface background), then user Row at the bottom (marginTop auto is not supported, so put it last).
- Dashboard main: top Row (Heading h2 + Row with Input search and Button), a Grid gridColumns "4" of stat Cards (Text label, Heading number, Badge delta), a Grid gridColumns "2" with a chart Card (Heading, Image with gradient background as a chart panel, Text caption) and a list Card (Rows of Icon + Stack(Text, Text) + Badge). Tables: build with a Stack of Rows; header Row has muted Text cells with equal width "25%".
- Auth screen: Section (alignItems center, justifyContent center, minHeight 800px) with one Card (maxWidth 400px, width 100%): Heading h2, Text, Stack of Inputs (placeholders "Email", "Password"), Button, Divider, Row of Buttons "Continue with Google" and "Continue with GitHub", small Text link. Sign-in is not live (nothing is stored), so say so in your final message.
- Settings screen: Row with Stack tabs (left) and Stack of Cards (right); each Card has a Heading, Text, and a Row of Input + Button.
- Empty and onboarding states: Card with Character (kind "plush" or a flat 2D character) above Heading and a primary Button.

### Full-platform checklist (an "A to Z" build means all of these)
1. Marketing home: navbar, hero, logo/stats band, 3 to 6 features, how it works (3 numbered Cards), testimonials, pricing, FAQ, final call to action, footer.
2. Pricing screen (display only).
3. Sign in and Create account screens (simulated).
4. Dashboard with sidebar, stat cards, chart panel, activity list.
5. At least two inner app screens (for example Projects list, Settings or Billing).
6. Consistent navigation text on every screen, same logo, same footer.
7. A Character or two for personality (hero, empty state, onboarding), always with an anim.
8. Final verification: get_project, count sections, confirm no empty Text, then export_code if the user wants code.

### Complete structures you can copy
Hero Section (send with add_node, no parentId):
{"type":"Section","name":"Hero","props":{},"style":{"display":"flex","flexDirection":"column","alignItems":"center","gap":"20px","padding":"96px 24px","textAlign":"center","width":"100%"},"children":[
 {"type":"Badge","name":"Launch badge","props":{"text":"New: team workspaces"},"style":{}},
 {"type":"Heading","name":"Hero headline","props":{"text":"Ship your product UI in an afternoon","level":"h1"},"style":{"fontSize":"56px","fontWeight":"700","lineHeight":"1.1","maxWidth":"780px"}},
 {"type":"Text","name":"Hero subtitle","props":{"text":"Compose screens from ready blocks, edit them live, and export clean React and Tailwind."},"style":{"fontSize":"18px","maxWidth":"620px"}},
 {"type":"Row","name":"Hero actions","props":{},"style":{"gap":"12px","justifyContent":"center"},"children":[
  {"type":"Button","name":"Primary action","props":{"text":"Start building"},"style":{"paddingX":"22px","paddingY":"12px","fontSize":"14px"}},
  {"type":"Button","name":"Secondary action","props":{"text":"See pricing"},"style":{"paddingX":"22px","paddingY":"12px","fontSize":"14px","background":"transparent","color":"#f2f2f4","borderWidth":"1px","borderColor":"#2b2b34"}}]},
 {"type":"Character","name":"Hero mascot","props":{"kind":"plush","plush":"puff","anim":"bounce","speed":"1"},"style":{"width":"220px","height":"220px"}}]}

Feature grid:
{"type":"Section","name":"Features","props":{},"style":{"padding":"80px 24px","gap":"32px","width":"100%","alignItems":"center"},"children":[
 {"type":"Heading","name":"Features title","props":{"text":"Everything you need to launch","level":"h2"},"style":{"fontSize":"32px","fontWeight":"650","textAlign":"center"}},
 {"type":"Grid","name":"Feature grid","props":{},"style":{"gridColumns":"3","gap":"24px","width":"100%","maxWidth":"1120px"},"children":[
  {"type":"Card","name":"Feature live editing","props":{},"style":{},"children":[
   {"type":"Icon","name":"Icon","props":{"name":"zap"},"style":{"width":"24px","height":"24px","color":"#7c9cff"}},
   {"type":"Heading","name":"Title","props":{"text":"Live editing","level":"h3"},"style":{"fontSize":"18px"}},
   {"type":"Text","name":"Body","props":{"text":"Change text, color and layout and see it update instantly."},"style":{}}]}]}]}

Dashboard stat card:
{"type":"Card","name":"Stat revenue","props":{},"style":{},"children":[
 {"type":"Text","name":"Label","props":{"text":"Monthly revenue"},"style":{"fontSize":"12px"}},
 {"type":"Heading","name":"Value","props":{"text":"$48,200","level":"h3"},"style":{"fontSize":"32px","fontWeight":"700"}},
 {"type":"Badge","name":"Delta","props":{"text":"+12.4% this month"},"style":{"color":"#7fd49a","borderColor":"#24402f"}}]}

### Do and don't
DO: nest containers (Section > Stack/Row/Grid > Card > leaves), set width 100% on wide containers, give Rows a gap, keep contrast readable, repeat the same card structure for repeated items, use Icon names from section 8, use Characters with an anim, call get_project after every few writes.
DON'T: add children to leaf nodes, use flexWrap, calc(), CSS classes, className, raw HTML, markdown inside text, emoji, outside image URLs, lorem ipsum, empty Sections, or a second Page. Don't use Image with an outside src (it is blocked); use gradients. Don't promise real payments, real accounts, or real AI.

## 10. Storage
Projects are stored durably on the server. If a project returns 404 the user revoked or deleted it: ask them to press Create API key again.
`;
