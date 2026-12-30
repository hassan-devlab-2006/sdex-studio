import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
if (!fs.existsSync(nextCli)) throw new Error("Next.js is not installed; run the project's package install first.");
const result = spawnSync(process.execPath, [nextCli, "build"], { cwd: root, stdio: "inherit" });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

// The standalone server expects its static chunks beside server.js. Electron's dev launch uses
// this tree directly, so keep CSS, JS and build assets here instead of relying on the packager to
// add them later. The package then copies one self-contained runtime tree.
const standaloneRoot = path.resolve(root, ".next", "standalone");
const staticSource = path.resolve(root, ".next", "static");
const staticTarget = path.resolve(standaloneRoot, ".next", "static");
if (!staticTarget.startsWith(standaloneRoot + path.sep)) throw new Error("refusing to copy static assets outside standalone output");
if (fs.existsSync(staticSource)) fs.cpSync(staticSource, staticTarget, { recursive: true, force: true });

// Next copies `public/` into standalone by default. Prune only generated copies after success;
// never move, rename, or delete source files, so a failed/interrupted build cannot lose them.
const standalonePublic = path.resolve(root, ".next", "standalone", "public");
if (standalonePublic !== path.join(root, ".next", "standalone", "public")) throw new Error("refusing to prune an unexpected path");
for (const name of ["brandimg", "brandlogos", "brandfonts", "characters", "mascots", "emoji"]) {
  fs.rmSync(path.join(standalonePublic, name), { recursive: true, force: true });
}
if (standaloneRoot !== path.join(root, ".next", "standalone")) throw new Error("refusing to prune an unexpected path");
for (const name of [".forge-data", "release", "release-nsis-final"]) {
  fs.rmSync(path.join(standaloneRoot, name), { recursive: true, force: true });
}
console.log("Lean standalone output: optional assets, local session data, and saved release artifacts were excluded; source directories were left untouched.");
