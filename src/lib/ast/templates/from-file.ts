import type { ForgeNode } from "../types";
import { uniqueIds } from "./loaders";
import { validateNode } from "../validate";

/**
 * A template that came back from a device.
 *
 * The gallery's Download writes two files: the generated code as a zip, and the template's own tree
 * as JSON with format "sdex-studio/template". This reads that JSON back, so a template a person
 * saved last month can be opened here again, on this machine or another one.
 */

export type TemplateFile = { name: string; node: ForgeNode };

const FORMAT = "sdex-studio/template";
export const MAX_TEMPLATE_FILE_BYTES = 20_000_000;

export function parseTemplateFile(text: string): TemplateFile | { error: string } {
  if (text.length > MAX_TEMPLATE_FILE_BYTES || new TextEncoder().encode(text).byteLength > MAX_TEMPLATE_FILE_BYTES) {
    return { error: "That template is too large to open (the limit is 20 MB)." };
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: "That file is not JSON, so it is not a template file." };
  }
  if (!data || typeof data !== "object") return { error: "That file is empty." };
  const file = data as { format?: unknown; version?: unknown; name?: unknown; tree?: unknown };
  if (file.format !== FORMAT) return { error: "That is not a template file from SDEX Studio." };
  if (typeof file.version !== "number" || file.version > 1) {
    return { error: `That template was written by a newer version (${String(file.version)}), so this build cannot read it.` };
  }
  const tree = file.tree as ForgeNode | undefined;
  if (!tree || typeof tree !== "object" || typeof tree.type !== "string") {
    return { error: "That template file has no tree in it." };
  }
  const issues = validateNode(tree);
  if (issues.length) return { error: `That template contains invalid blocks (${issues[0].path}: ${issues[0].problem}).` };
  const name = typeof file.name === "string" && file.name.trim() ? file.name.trim().slice(0, 80) : "Downloaded template";
  // The ids in the file came from another session, so they get fresh ones before it joins a project.
  return { name, node: uniqueIds(tree) };
}
