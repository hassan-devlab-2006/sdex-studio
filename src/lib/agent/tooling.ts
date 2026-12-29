/**
 * One registry for the agent's tools, shared by the in-app agent and the MCP path.
 *
 * `createDefaultToolRegistry` registers the typed foundation tools (ARIA snapshots, structural diffs,
 * reference-to-build) and `createMcpAdapter` exposes any registry as MCP `listTools` / `callTool`. Both
 * were written and neither was called, so the two paths had no registry in common. This is that
 * registry, built once with the editor's bindings, so a tool the app registers is a tool MCP can call
 * and there is one place where a tool's tier and cost are declared.
 *
 * Why this lives on the editor side rather than in a route: the tools read a live canvas element
 * (`getCanvasRoot`), which only exists in the page.
 */

import { createDefaultToolRegistry, type DefaultToolBindings } from "./defaultTools";
import { createMcpAdapter } from "./mcpAdapter";
import type { UnifiedToolRegistry } from "./toolRegistry";

export type EditorTooling = {
  registry: UnifiedToolRegistry;
  /** The same registry, spoken as MCP. */
  adapter: ReturnType<typeof createMcpAdapter>;
};

export function createEditorTooling(bindings: DefaultToolBindings): EditorTooling {
  const registry = createDefaultToolRegistry(bindings);
  return { registry, adapter: createMcpAdapter(registry) };
}
