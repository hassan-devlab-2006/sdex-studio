# SDEX Studio — Engineering Roadmap

Verified baseline: `main` at `97110c4` (`fix: update Next.js to 16.5.3 security release`).

## Phase 0 — Hygiene & Failing Checks
- [ ] Reconcile `pnpm-lock.yaml` vs `package-lock.json` after verifying `.github/workflows/windows.yml` and `.github/workflows/deploy.yml`.
- [ ] Consolidate duplicate Preview triggers (`header-preview-btn` introduced in `419d4f9` vs original `preview-btn`) and update `scripts/preview-condition-test.mjs`.
- [ ] Sync `CLAUDE.md` with actual repository modules (for example, `src/lib/trashStore.ts`).

## Phase 1 — Atomic State, Ordering & Onboarding Primitives
- [x] Add `src/lib/editor/fractionalOrder.ts` — O(1) lexicographical keys for cross-project drag-and-drop.
- [x] Add `src/lib/editor/patchHistory.ts` — `immer` JSON Patch Undo/Redo with grouped Agent Run transaction rollback.
- [x] Add `src/components/editor/GhostHandTour.tsx` — non-blocking animated gray-hand first-run overlay (`prefers-reduced-motion` aware).
- [ ] Wire `patchHistory` and `fractionalOrder` into `src/components/editor/Editor.tsx` and `src/lib/editor/dragStore.ts`.
- [ ] Mount `GhostHandTour` on the dual-project first-run Canvas state.

## Phase 2 — Round-Trip Code <-> Design & Style Isolation
- [ ] Use format/comment-preserving AST edits (`recast`) for routine Canvas -> Code updates in `src/lib/codegen/code-to-canvas.ts`.
- [ ] Scope `ts-morph` strictly to targeted globs during cross-project imports/renames.
- [ ] Isolate raw imported site previews in sandboxed `iframe`s and dragged canvas sections using `Shadow DOM` + `@layer` + CSS logical properties (RTL).
- [ ] Apply `content-visibility: auto` + `contain-intrinsic-size` on off-screen sections to keep multi-project rendering smooth.

## Phase 3 — Hybrid Agent Vision & Control
- [ ] Add scoped ARIA Snapshot + hash caching tool as the default low-token read surface for `src/lib/agent/` and `src/server/api/mcp.ts`.
- [ ] Add on-demand `capturePage` screenshot tool for visual verification (layout, colors, overlap).
- [ ] Keep every agent tool as a plain typed function shared across the internal SDK and MCP server.
- [ ] Keep `electron/preload.cjs` strictly allowlisted with one IPC method per operation; validate all inputs in `electron/main.cjs`.
