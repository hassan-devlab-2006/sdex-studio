/**
 * The write itself.
 *
 * `write-file-atomic` is used rather than hand-rolled temp+rename: it writes beside the target, flushes,
 * renames, keeps the mode and the ownership, and refuses to write through a symlink - all of which is
 * exactly the list of things a hand-rolled version gets wrong on Windows. The hand-rolled writer in
 * folder.ts stays as the fallback for the case where the module is not there.
 */

import { writeFileAtomic } from "./folder";

type WriteAtomic = (path: string, data: string, options?: { encoding?: string; fsync?: boolean }) => Promise<void>;

async function library(): Promise<WriteAtomic | null> {
  try {
    const name = "write-file-atomic";
    const module = (await import(/* @vite-ignore */ name)) as unknown as { default?: WriteAtomic } & WriteAtomic;
    return (module.default ?? module) as WriteAtomic;
  } catch {
    return null;
  }
}

/** Write one file, atomically, with the previous content kept beside it. */
export async function writeAtomic(target: string, content: string): Promise<{ ok: true; via: "library" | "fallback" } | { ok: false; error: string }> {
  const write = await library();
  try {
    if (write) {
      // Keep the old bytes: the feature's promise is that a bad edit can be undone on disk.
      try {
        const fs = await import("node:fs/promises");
        await fs.copyFile(target, `${target}.bak`);
      } catch {
        /* nothing there to keep */
      }
      await write(target, content, { encoding: "utf8", fsync: true });
      return { ok: true, via: "library" };
    }
    await writeFileAtomic(target, content);
    return { ok: true, via: "fallback" };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "the write failed" };
  }
}
