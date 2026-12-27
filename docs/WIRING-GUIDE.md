# Foundation Modules — Integration & Wiring Guide

All modules added on `feat/foundation-core-modules` are strictly typed, zero-dependency, and ready to connect incrementally without rewriting existing files blindly.

## 1. Local Verification Before Merging PR #1
```bash
pnpm tsc --noEmit
npx tsx scripts/foundation-modules.test.mts
npx tsx scripts/foundation-extended.test.mts
```

## 2. Wire Atomic Undo/Redo + Agent Transactions (`src/components/editor/Editor.tsx`)
```ts
import { usePatchHistory } from "@/lib/editor/usePatchHistory";

const history = usePatchHistory(initialProjectState);
// User edit:
history.apply((draft) => { /* mutate draft */ }, "Move section", "user");
// Multi-step agent run:
history.beginTx("Build pricing section", "agent");
// ... tool edits call history.apply(..., "agent") ...
history.commitTx(); // or history.rollbackTx() on failure/cancel
```

## 3. Wire Cross-Project Drag & Drop (`src/lib/editor/dragStore.ts`)
```ts
import { prepareCrossProjectDrop } from "@/lib/editor/dragSession";

const drop = prepareCrossProjectDrop({
  sourceProjectId,
  sourceNode,
  sourceCss,
  targetExistingIds,
  prevSiblingOrderKey,
  nextSiblingOrderKey,
});
// Insert drop.clonedNode with drop.orderKey and mount drop.isolatedCss via mountIsolatedShadowSection()
```

## 4. Mount First-Run Gray Hand & Live Agent Cursor (`src/components/editor/Editor.tsx`)
```tsx
import { GhostHandTour } from "@/components/editor/GhostHandTour";
import { AgentGhostCursor } from "@/components/editor/AgentGhostCursor";
import { AgentActivityDrawer } from "@/components/editor/AgentActivityDrawer";
import { PermissionPromptCard } from "@/components/editor/PermissionPromptCard";
import { useAgentGhost } from "@/lib/agent/useAgentGhost";
```
- Pass `completedByAction={hasDraggedOnce}` to `<GhostHandTour />` so it disappears immediately on the first real drag.
- Feed `agent.cursor` to `<AgentGhostCursor state={agent.cursor} />`.
- Wire `agent.pause` / `agent.resume` / `agent.stop` and `history.rollbackTx` into `<AgentActivityDrawer />`.

## 5. Wire Shared Tools into MCP (`src/server/api/mcp.ts`)
```ts
import { createDefaultToolRegistry } from "@/lib/agent/defaultTools";
import { createMcpAdapter } from "@/lib/agent/mcpAdapter";

const registry = createDefaultToolRegistry({ getCanvasRoot, getPinnedReferences });
const mcpAdapter = createMcpAdapter(registry);
```

## 6. Wire Electron IPC Allowlist (`electron/preload.cjs` & `electron/main.cjs`)
- Expose one explicit method per channel listed in `ALLOWED_IPC_CHANNELS` (`src/lib/electron/ipcAllowlist.ts`).
- Reject unknown channels and invalid payloads inside `electron/main.cjs` using `validateCapturePagePayload`, `validateReadAriaPayload`, `validateCancelRunPayload`, and `validateExportZipPayload`.

## 7. Remaining Phase 0 Cleanup (Direct PR Once Verified)
- Remove stale `package-lock.json` after confirming `.github/workflows/windows.yml` and `.github/workflows/deploy.yml` use `pnpm-lock.yaml` exclusively.
- Unify `header-preview-btn` (`419d4f9`) and `preview-btn` in `Chrome.tsx` / `Editor.tsx` and update `scripts/preview-condition-test.mjs`.
- Update `CLAUDE.md` to reflect existing modules such as `src/lib/trashStore.ts`.
