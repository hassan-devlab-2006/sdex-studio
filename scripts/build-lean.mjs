import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
if (!fs.existsSync(nextCli)) throw new Error("Next.js is not installed; run the project's package install first.");
const result = spawnSync(process.execPath, [nextCli, "build"], { cwd: root, stdio: "inherit" });
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);

// Next copies `public/` into standalone by default. Prune only the generated copy after success;
// never move, rename, or delete the source assets, so a failed/interrupted build cannot lose them.
const standalonePublic = path.resolve(root, ".next", "standalone", "public");
if (standalonePublic !== path.join(root, ".next", "standalone", "public")) throw new Error("refusing to prune an unexpected path");
for (const name of ["brandimg", "brandlogos", "brandfonts", "characters", "mascots", "emoji"]) {
  fs.rmSync(path.join(standalonePublic, name), { recursive: true, force: true });
}
console.log("Lean standalone output: optional asset folders were excluded; public source directories were left untouched.");
