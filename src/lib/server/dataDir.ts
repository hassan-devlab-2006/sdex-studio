import path from "node:path";

/**
 * Where the server keeps everything it writes: sessions, projects, blobs, keys, the machine list.
 *
 * A packaged desktop app may not write inside its own installation directory. On Windows an MSIX
 * installs under C:\Program Files\WindowsApps, which is read-only, so the old default (a .forge-data
 * folder next to the server) failed with EPERM and the editor answered 500 on its first request.
 * The desktop shell therefore hands us a directory it knows is writable, and everything else keeps
 * the behaviour it had: /tmp on Vercel, .forge-data next to the working directory everywhere else.
 */
export function dataRoot(): string {
  const override = process.env.FORGE_DATA_DIR;
  if (override && override.trim()) return override.trim();
  return path.join(process.env.VERCEL ? "/tmp" : process.cwd(), ".forge-data");
}
