/**
 * The shell's folder bridge, as the renderer sees it.
 *
 * The renderer never gets a filesystem handle. It can ask for a folder, ask for that folder's sources,
 * and ask for one file to be written back - and nothing else crosses. Everything here is optional:
 * in the browser there is no shell, and a linked folder is a desktop feature.
 */

export type FolderPick = { ok?: boolean; path?: string; error?: string };
export type FolderRead = { ok?: boolean; files?: { path: string; text: string }[]; skipped?: { path: string; reason: string }[]; error?: string };
export type FolderWrite = { ok?: boolean; error?: string };

export type FolderChangeEvent = { root: string; event: "add" | "change" | "unlink"; path: string };

export type FolderBridge = {
  pick: () => Promise<FolderPick>;
  read: (root: string) => Promise<FolderRead>;
  write: (payload: { root: string; path: string; content: string }) => Promise<FolderWrite>;
  /** Watch the folder for changes made outside the app; resolves once the watcher is running. */
  watch?: (root: string) => Promise<{ ok?: boolean; error?: string }>;
  unwatch?: () => Promise<{ ok?: boolean }>;
  /** Called with every change. Returns the unsubscribe function. */
  onChanged?: (listener: (change: FolderChangeEvent) => void) => () => void;
};

export function folderBridge(): FolderBridge | null {
  if (typeof window === "undefined") return null;
  const bridge = (window as unknown as { forgeDesktop?: { folder?: FolderBridge } }).forgeDesktop?.folder;
  if (!bridge || typeof bridge.pick !== "function" || typeof bridge.read !== "function") return null;
  return bridge;
}

/** The last segment of a folder path: what a person calls the folder they picked. */
export function folderLabel(root: string | null | undefined): string | null {
  if (!root) return null;
  return root.split(/[\\/]/).filter(Boolean).pop() ?? root;
}
