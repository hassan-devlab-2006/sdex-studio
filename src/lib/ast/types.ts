import type { ForgeTheme } from "./theme";
import type { CodeFileIssue } from "../codegen/code-files";

export type Styles = Record<string, string>;

export type ForgeNode = {
  id: string;
  type: string;
  name: string;
  props: Record<string, string>;
  style: Styles;
  children: ForgeNode[];
  /**
   * Where this block sits among its siblings, as a fractional key. Optional and additive: a document
   * saved before it existed has none and is filled in on load (lib/ast/order), and the array is still
   * what draws and exports the page. Absent on the root.
   */
  order?: string;
  /**
   * On a group: where its children came from. The order of the siblings at the moment of grouping,
   * so ungrouping can drop each child back into its own slot instead of stacking them at the
   * group's index. Absent on everything that was not made by grouping.
   */
  origin?: { parentId: string; order: string[] };
};

export type ForgeProject = {
  id: string;
  name: string;
  ast: ForgeNode;
  theme?: ForgeTheme;
  /** Edited generated sources and Code-created files, stored with this project. */
  codeFiles?: Record<string, string>;
  /** Imported paths that remain visible but cannot currently be edited as UTF-8 text. */
  codeFileIssues?: Record<string, CodeFileIssue>;
};

export type Selection = { projectId: string; nodeId: string } | null;


export type Device = "desktop" | "tablet" | "mobile";

let counter = 0;

export function uid(prefix = "n"): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}
