# Real Codebase Bug & Performance Audit (`sdex-studio`)

All findings below are verified directly against commit diffs in `hassan-devlab-2006/sdex-studio`.

## Fixed in This Branch (`feat/foundation-core-modules`)
1. **Arabic/Unicode & multi-line JSX false conflicts in `src/lib/codegen/design-override-text.ts` (from `9490a7e`)**
   - `mergeDesignText` previously required `raw === generatedText(before)`, where `SAFE_TEXT` allowed only ASCII word/punctuation characters. Plain Arabic JSX text nodes (`<p data-forge-id="a">مرحبا</p>`) always failed and reported a conflict.
   - It also compared against `child.getFullStart()`, so Prettier/multi-line formatted JSX (`\n  Old text\n`) failed to merge.
   - **Fixed directly in `src/lib/codegen/design-override-text.ts`** with regression tests in `scripts/design-override-unicode.test.mts`.

## Verified High-Impact Findings Still Open on `main`
2. **Full multi-project snapshot duplication in `src/components/editor/Editor.tsx` (`9490a7e`, lines 580-595)**
   - `commit(next: ForgeProject[])` pushes the entire `projects: ForgeProject[]` array (all ASTs + all full-file `codeFiles` strings) into `history.past.slice(-49)` on every single edit.
   - Combined with `syncCodeEditsToCanvasByFile` (`src/lib/codegen/code-to-canvas.ts`, line 765) unconditionally pushing every synced file into `preservedPaths`, `project.codeFiles` retains whole-file copies even when no comments exist — multiplying memory and save cost by up to 50×.
   - **Fix ready:** wire `src/lib/editor/usePatchHistory.ts` (`immer` JSON patches) and only add a path to `preservedPaths` when it actually contains user comments/non-generated content.

3. **Duplicate Preview button bypassing E2E check (`419d4f9` vs `b19a6fc`)**
   - `419d4f9` re-added `onPreview` to `TopBar` (`src/components/editor/Chrome.tsx`) using `data-testid="header-preview-btn"` and updated `scripts/preview-condition-test.mjs` to click that ID instead of reconciling with `[data-testid="preview-btn"]`.

4. **Lockfile mismatch (`97110c4`)**
   - `97110c4` bumped `next` to `^16.5.3` in `package.json` and `pnpm-lock.yaml`, while a stale `package-lock.json` still exists in root.
   - Confirm `.github/workflows/windows.yml` and `.github/workflows/deploy.yml` install strictly with `pnpm`, then remove `package-lock.json`.

5. **PR checks not firing on feature branches**
   - `PR #1` reported `0` check runs because workflows are not currently triggered on `pull_request` events for `feat/*`. Adding a fast `pull_request` check (typecheck + `*.test.mts`) will catch regressions automatically before merge.
