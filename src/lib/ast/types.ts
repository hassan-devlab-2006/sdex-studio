import type { ForgeTheme } from "./theme";

export type Styles = Record<string, string>;

export type ForgeNode = {
  id: string;
  type: string;
  name: string;
  props: Record<string, string>;
  style: Styles;
  children: ForgeNode[];
};

export type ForgeProject = {
  id: string;
  name: string;
  ast: ForgeNode;
  theme?: ForgeTheme;
};

export type Selection = { projectId: string; nodeId: string } | null;

export type DragMode = "copy" | "move" | "swap";

export type Device = "desktop" | "tablet" | "mobile";

let counter = 0;

export function uid(prefix = "n"): string {
  counter += 1;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}
