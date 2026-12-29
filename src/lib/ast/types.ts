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
  /**
   * On a block that came from another project: which project it came out of, and the stylesheet that
   * project carried, if it had one. A section keeps this after it lands, so the canvas can show its
   * own rules inside a `@layer` scoped to that project instead of letting them loose on the site it
   * was dropped into. Absent on everything that was made in the project it sits in.
   */
  importedFrom?: { projectId: string; css?: string };
};

export type ForgeProject = {
  id: string;
  name: string;
  ast: ForgeNode;
  /**
   * The real folder this project is linked to, when it is linked rather than imported. Design edits are
   * written back to the files there and nothing about the source is copied into the app's storage, so
   * this path is the only record of where the code lives.
   */
  folderPath?: string;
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
