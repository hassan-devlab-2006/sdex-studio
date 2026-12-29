/**
 * What to do when the folder changes underneath the app.
 *
 * A linked folder belongs to the person and to their editor, not to this one. So a change arriving from
 * outside is normal, and the canvas has to follow it - but not in the middle of a write, where reloading
 * would drop a change that is half on its way to disk. In that moment the two versions are both kept:
 * the file on disk as it now is, and the previous one beside it as the backup the writer always leaves.
 * The person is told, because the next thing they see depends on which one they meant.
 */

export type FolderChange =
  | { action: "reload" }
  | { action: "hold"; message: string }
  | { action: "ignore"; reason: string };

export function decideFolderChange(options: {
  /** The folder the change was reported for. */
  root: string;
  /** The folder this project is bound to, or null when it is not linked. */
  boundRoot: string | null;
  /** True while a write to this folder is in flight. */
  writing: boolean;
  /** True when the change was made by the app itself, which already knows about it. */
  fromApp: boolean;
}): FolderChange {
  if (!options.boundRoot) return { action: "ignore", reason: "this project is not linked to a folder" };
  if (options.root !== options.boundRoot) return { action: "ignore", reason: "that change belongs to another folder" };
  if (options.fromApp) return { action: "ignore", reason: "the app made this change itself" };
  if (options.writing) {
    return {
      action: "hold",
      message: "The folder changed while a save was in flight. Nothing was overwritten: the file on disk is the newer one and your previous version is beside it as a .bak file. Re-read the folder when you are ready.",
    };
  }
  return { action: "reload" };
}

/** A path that stays inside the folder it was given, or null when it would escape it. */
export function pathInsideRoot(root: string, relative: string): string | null {
  const normalizedRoot = root.replace(/\\/g, "/").replace(/\/+$/, "");
  const normalizedPath = relative.replace(/\\/g, "/");
  if (!normalizedPath || normalizedPath.startsWith("/") || /^[a-zA-Z]:/.test(normalizedPath)) return null;
  const parts: string[] = [];
  for (const part of normalizedPath.split("/")) {
    if (part === "" || part === ".") continue;
    if (part === "..") {
      if (!parts.length) return null;
      parts.pop();
      continue;
    }
    parts.push(part);
  }
  if (!parts.length) return null;
  return `${normalizedRoot}/${parts.join("/")}`;
}
