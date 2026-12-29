/**
 * A project bound to a real folder.
 *
 * An imported project holds a copy of the code; a linked one holds the folder. Design edits are written
 * back to the files the edit touched, and nothing about the source is copied into the app's own
 * storage, so the folder stays the truth and the canvas is a view of it.
 *
 * Two rules this file exists to keep:
 *  - a write is atomic: the new bytes go to a temporary file beside the target, are flushed to the
 *    disk, and only then take the target's name. A crash leaves either the old file or the new one,
 *    never half of one.
 *  - a write touches only the files whose generated content actually changed. A design edit to one
 *    section rewrites that section's file and leaves every other byte in the folder alone.
 */

import fs from "node:fs/promises";
import path from "node:path";

/** What a linked project is allowed to read. Code and styles; never binaries, never a whole tree. */
export const LINKED_EXTENSIONS = [".tsx", ".jsx", ".ts", ".js", ".css", ".html"] as const;
export const LINKED_LIMITS = {
  maxFiles: 200,
  maxFileBytes: 512 * 1024,
  maxTotalBytes: 8 * 1024 * 1024,
  /** A linked folder is a project, not a home directory: anything deeper than this is skipped. */
  maxDepth: 8,
} as const;

export type LinkedSource = { path: string; text: string };
export type ReadFolderResult = { files: LinkedSource[]; skipped: { path: string; reason: string }[] };

const IGNORED_DIRS = new Set(["node_modules", ".git", ".next", "dist", "build", "out", ".turbo", "coverage"]);

/**
 * Every readable source file under `root`, with paths relative to it and forward slashes, so a path in
 * the project means the same thing on Windows and on macOS.
 */
export async function readLinkedFolder(root: string): Promise<ReadFolderResult> {
  const files: LinkedSource[] = [];
  const skipped: { path: string; reason: string }[] = [];
  let total = 0;

  const walk = async (dir: string, depth: number): Promise<void> => {
    if (depth > LINKED_LIMITS.maxDepth) return;
    let entries: import("node:fs").Dirent[];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch (error) {
      skipped.push({ path: dir, reason: error instanceof Error ? error.message : "unreadable folder" });
      return;
    }
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name);
      const relative = path.relative(root, full).split(path.sep).join("/");
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
        await walk(full, depth + 1);
        continue;
      }
      if (!entry.isFile()) continue;
      if (!LINKED_EXTENSIONS.some((extension) => entry.name.toLowerCase().endsWith(extension))) continue;
      if (files.length >= LINKED_LIMITS.maxFiles) {
        skipped.push({ path: relative, reason: `more than ${LINKED_LIMITS.maxFiles} files` });
        continue;
      }
      try {
        const stat = await fs.stat(full);
        if (stat.size > LINKED_LIMITS.maxFileBytes) {
          skipped.push({ path: relative, reason: `larger than ${LINKED_LIMITS.maxFileBytes} bytes` });
          continue;
        }
        if (total + stat.size > LINKED_LIMITS.maxTotalBytes) {
          skipped.push({ path: relative, reason: "the folder is larger than the link allows" });
          continue;
        }
        const text = await fs.readFile(full, "utf8");
        total += stat.size;
        files.push({ path: relative, text });
      } catch (error) {
        skipped.push({ path: relative, reason: error instanceof Error ? error.message : "unreadable file" });
      }
    }
  };

  await walk(root, 0);
  return { files, skipped };
}

export type WriteOutcome = { written: string[]; backedUp: string[]; failed: { path: string; error: string }[] };

/**
 * Write one file atomically, keeping the previous content beside it as `<name>.bak`.
 *
 * The temporary file is created in the same folder as the target, because a rename across volumes is a
 * copy and a copy is not atomic.
 */
export async function writeFileAtomic(target: string, content: string, options: { backup?: boolean } = {}): Promise<void> {
  // A symlink points somewhere this project does not own. Writing through it would change a file
  // outside the folder the person linked, so it is refused rather than followed.
  const existing = await fs.lstat(target).catch(() => null);
  if (existing?.isSymbolicLink()) throw new Error(`${path.basename(target)} is a symlink, and a linked project does not write through one`);
  const dir = path.dirname(target);
  await fs.mkdir(dir, { recursive: true });
  const temporary = path.join(dir, `.${path.basename(target)}.${process.pid}.${Date.now()}.tmp`);
  const handle = await fs.open(temporary, "w");
  try {
    await handle.writeFile(content, "utf8");
    // Flush the bytes before the name moves: a rename that lands first can expose an empty file.
    await handle.sync();
  } finally {
    await handle.close();
  }
  if (options.backup !== false) {
    try {
      await fs.copyFile(target, `${target}.bak`);
    } catch {
      // No previous file: nothing to keep.
    }
  }
  await fs.rename(temporary, target);
}

/**
 * Write the files a design edit changed, and only those.
 *
 * `generated` is the project's code as the editor would export it, keyed by path relative to the linked
 * folder. A path is written when it exists in the folder and its content differs from what is on disk:
 * a file the edit did not touch generates the same text it already has, so it is not opened at all.
 */
export async function writeChangedFiles(
  root: string,
  generated: { path: string; content: string }[],
  onDisk: Map<string, string>,
): Promise<WriteOutcome> {
  const written: string[] = [];
  const backedUp: string[] = [];
  const failed: { path: string; error: string }[] = [];

  for (const file of generated) {
    const current = onDisk.get(file.path);
    if (current === undefined) continue; // not a file this folder holds: never create one
    if (current === file.content) continue; // this edit did not change it
    const target = path.join(root, file.path);
    try {
      await writeFileAtomic(target, file.content);
      written.push(file.path);
      backedUp.push(`${file.path}.bak`);
    } catch (error) {
      failed.push({ path: file.path, error: error instanceof Error ? error.message : "the write failed" });
    }
  }

  return { written, backedUp, failed };
}
