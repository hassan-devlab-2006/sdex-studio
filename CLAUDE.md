# SDEX Studio — working notes for the next engineer or agent

You have no context. This file is the context.

## What the product is

SDEX Studio is a desktop program (Electron shell around a Next.js app) for building websites by
editing a tree of blocks on a canvas, with an in-product AI agent that can read and change the same
tree through tools. The web deploy at https://sdex-studio.vercel.app is the preview surface; the
desktop shell is the primary target. Nothing in the editor reads the URL or assumes a browser tab.

## Architecture map

**The document tree.** `src/lib/ast/types.ts`: `ForgeNode { id, type, name, props, style, children }`.
A project is `ForgeProject { id, name, ast, theme }`. The root node is `type: "Page"`. Screens are
top-level children carrying `props.view` (a name; `a|b` shows one block on two screens), and
`props.view0` on the Page is the start screen. There is no separate page list: a screen exists
because blocks point at it.

**The canvas.** `src/components/editor/Canvas.tsx` renders the tree, filters children by the current
screen, and owns selection, hover, drag and the drop indicators. `SelectionSlots.tsx`,
`PropertiesPanel.tsx`, `Library.tsx`, `ProjectsPanel.tsx`, `Versions*`, `Preview.tsx` are the panels.

**The command path — every mutation goes through one function.** `Editor.tsx` holds
`projects` state and a `commit(next: ForgeProject[])` that pushes the previous projects onto a
history stack (last 50), sets the new projects, and marks the document dirty. Every button, menu,
drag, property edit and agent write ends in `commit`. Undo/redo (`Ctrl+Z`, `Shift+Ctrl+Z`) walks that
stack. Two refs exist for one reason: a run can create a project and then edit it in the same turn,
so `liveProjects` and `liveActiveId` are updated inside `commit` and read by the agent's commit path
instead of the render closures.

**The agent's commit path.** `Editor.tsx` builds a `toolContext()` and hands it to `AgentChat`.
`toolContext.commit(label, change)` takes a function `(ast) => ast | { error }`, applies it to the
live tree, and calls the editor's own `commit`. One tool call therefore equals one intent equals one
undo step, and the toast reads `Agent · Edited content`.

**Storage.** `src/lib/server/store.ts` — sessions at `sessions/<sessionId>.json`; the session id
`c_…` lives in the browser's localStorage (`sessionId()` in `src/lib/persist.ts`), validated by
`validSessionId` in `src/lib/server/sessions.ts`. Locally everything sits under `.forge-data/`
(gitignored); on Vercel it goes to Blob when `BLOB_READ_WRITE_TOKEN` is set. Agent keys live at
`agent-keys/<sessionId>.json`, never on the session record. Agent reports live at
`reports/<sessionId>.json`.

**Server routes.** `src/app/api/v1/agent/chat` (SSE stream, provider-aware), `src/app/api/v1/agent/key`
(save/status/clear, provider detection from key shape), `src/app/api/v1/agent/reports` (agent
feedback log), plus `src/app/api/v1/projects/*`, `components`, `export`, `sync`, `ws`, `mcp`.

**The desktop shell.** `electron/main.cjs` (347 lines) spawns the Next standalone server on an
OS-assigned port, opens a `BrowserWindow`, and owns the project files on disk plus the native window
controls the home header draws. `electron/preload.cjs` exposes the bridge. `electron-builder.yml`
packs NSIS for Windows and copies `.next/standalone` and `.next/static` in as resources. There is a
failure screen for every way the app can fail to start.

## The in-product agent

- **Provider seam.** `src/lib/agent/provider.ts` defines `ModelProvider` (`stream(request, onEvent)`)
  and `providerRegistry`. `src/lib/agent/remote.ts` holds the two providers, key status, save/clear,
  and `connectIfSaved()`. Gemini and Agnes both speak through the same seam; the chat route picks the
  branch from the saved provider.
- **Keys.** Saved through `/api/v1/agent/key`, held server-side (`src/lib/server/agentKeys.ts`),
  never returned to the page. The shape decides the provider: `AIza…` is Gemini, `sk-…` is Agnes.
  Default Agnes model is `agnes-3.0-flash` (their docs retire `agnes-2.5-flash` on 2026-11-30; a key
  saved under the old name is moved to the new one at request time in the chat route).
- **The loop.** `src/components/editor/AgentChat.tsx`: send the turn, run the tools the model asks
  for against the live editor, push their results back, ask again, up to 6 steps per turn. Stop uses
  a real `AbortController` and lands between steps, keeping what already applied. Each run records
  itself as events in `src/lib/agent/dispatcher.ts` (`run.started`, `assistant.text.delta`,
  `tool.started`, `tool.arguments`, `tool.result`, `tool.failed`, `run.completed`, `run.cancelled`),
  and a stop reports `Stopped · N changes applied · M pending` from those events.
- **Context.** `buildContext()` in `src/lib/agent/tools.ts` sends project, page, selection, viewport,
  theme and the page tree. Over a 2,400-token budget it sends the outline without text and tells the
  model to use the read tools. It is rebuilt every step, so after a write the model sees the new tree.

### Tools and their status

Reads (working): `inspect_workspace`, `inspect_page`, `get_page_outline`, `get_node_detail`,
`get_node_children`, `search_nodes`, `list_sections`, `get_component_usage`, `get_related_nodes`.
Every read returns the revision it read.

Writes, each one commit / one undo step (working): `edit_content` (text, name and any props such as a
link target `go` or an image `src`), `set_style`, `insert_component`, `delete_elements`,
`duplicate_elements`, `move_elements`, `add_section` (the 25 Insert presets, by id or label),
`create_project`, `create_page`, `rename_page`, `delete_page`, `show_page`.

Feedback (working): `report_problem` — what I tried / what failed / what I need. It appears in the
conversation in the same turn and is written to `reports/<sessionId>.json`.

Missing intents (not built): `set_layout`, `resize_elements`, `swap_between_projects`,
`configure_navigation_and_forms`. Navigation links can be set today with `edit_content` and a `go`
property, but there is no single intent for wiring a navbar.

## How to run it

```
npm install
npm run dev            # next dev on port 3100 (needs a display for the browser, not for the server)
npm run build          # production build; needs ~4GB RAM, this sandbox OOMs, Vercel does not
npm test               # tsx scripts/test.mts, 12 groups, all green is the gate
npx tsc --noEmit       # the type gate
npx biome check <files>
npm run electron:dev   # needs a display (xvfb or a desktop session)
npm run electron:pack  # electron-builder --win; needs a Windows-capable runner
```

Deploy: `npx vercel deploy --prod --archive=tgz --yes --token …`, then confirm the alias with
`npx vercel inspect <deployment>` and read the Aliases block. A deploy that is not aliased is not
live.

## Known gaps, with the evidence

1. **No `set_layout` / `resize_elements`.** The agent can change style keys but has no intent for
   moving a block's size or a container's layout, so it works around it with `set_style`.
2. **`delete_elements` can be used to escape a dead end.** Observed 2026-12-05 21:53: after three
   `create_page` failures the model called `delete_elements` on the seed project. The prompt now says
   deleting is only for what the person asked to remove, but there is no trash with a restore window
   yet, so a delete is only undone by history.
3. **`create_page` used to refuse uselessly.** It answered "a screen named Pricing already exists".
   It now lists the screens that exist and tells the model to pick another name or extend an existing
   one. The model still reported it once after the fix (see `reports/`), so check that the new
   message is what reaches it.
4. **`report_problem` was not called after three failures** in the first build session
   (2026-12-05 21:53). The prompt now requires reporting the next thing after any tool error; the
   later session did report, three times.
5. **Stale project after `create_project`** (found by the agent itself, 2026-12-05 22:09): edits went
   to the previously open project. Fixed with `liveProjects` / `liveActiveId` refs and by reading the
   tool context through a ref in `AgentChat`. Re-verified: `create_project` then `add_section` lands
   on the new project.
6. **No grouped live view.** Cards appear per call; there is no goal grouping, no batch highlight, no
   region highlight above 5 elements.
7. **No per-run history entry.** History shows one entry per intent. A run cannot yet be undone as a
   whole, and there is no "Undo last agent change / Undo entire run / View changes" surface.
8. **No eye.** The agent cannot look at what it built. The agreed design: Electron
   `capturePage` on a hidden `BrowserWindow` at 1440, 768 and 390, loading the exported render of the
   same tree, waiting for `document.fonts.ready` plus one frame, height from `scrollHeight` capped
   near 8000px, downscaled to ~1568px on the longest side, sent back with console errors and the
   horizontal-overflow check. Not built; the `show:false` paint test has not been run.
9. **RTL and Arabic are not built.** Three separate directions are needed: app UI follows the UI
   language, the canvas preview follows the page's own `dir`, the code editor stays LTR. Drag X,
   resize handles, drop indicators, directional icons and numeric/colour values all need work.
10. **6 steps per turn.** A long build needs many turns; the loop stops at six tool rounds per turn.

## Acceptance test

The brief, verbatim:

> Build a project management SaaS platform for small teams. Include a homepage, features page,
> pricing page, and contact page. Use a clean modern visual style. Make navigation work and ensure
> the pages are responsive. Do not connect external services.

Pass criteria: four pages open; internal links work; consistent design tokens; 1440, 768 and 390 with
no horizontal overflow; every control has a real action or is clearly disabled; forms marked as demo;
the exported React + Tailwind project installs and builds clean.

Measure per run: time_to_first_visible_change, total run time, model latency, tool time, tokens, cost,
calls, retries, undos, manual interventions, export build, responsive pass, broken links. Ten runs,
report P50 and P90, and require 8 of 10 before calling it stable. The agent's build time divided by a
hand-built time must be ≤ 0.70.

## Next steps, in order

1. Fix what the last session's `report_problem` calls named, then re-run the session and compare the
   report count and the time.
2. `set_layout`, `resize_elements`, then `configure_navigation_and_forms` (a navbar intent), then
   `swap_between_projects`.
3. Trash with a restore window for deletes, so no delete is final without a prompt.
4. The grouped live view and the per-run history entry with "Undo entire run".
5. The eye (Electron capturePage), with latency and token cost measured for one review cycle before
   it is on by default.
6. RTL, in the three directions above.
7. The acceptance run: ten runs, P50/P90, the 0.70 ratio, export build in CI.
