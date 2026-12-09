import fs from "node:fs/promises";
import path from "node:path";
import { importRepo, persistImport, importMeta, readImportedFileFrom, pruneImports, NEVER_STORE_RULES } from "../src/lib/server/importProject";
import { dataRoot } from "../src/lib/server/dataDir";
import { get } from "../src/lib/server/storage";

let fails = 0;
const check = (name: string, ok: boolean, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); if (!ok) fails += 1; };

const OWNER = "proj_test_a";
const url = process.argv[2] ?? "https://github.com/sindresorhus/is-plain-obj";

/* ---------- 1. a real clone survives losing local state, for its owner only ---------- */
const r = await importRepo(url, undefined, OWNER);
if (!r.ok) { console.log("IMPORT FAILED", r.failure, r.message); process.exit(1); }
const meta = await importMeta(path.basename(r.dir));
check("import persisted with an owner", Boolean(meta) && meta!.owner === OWNER, `kept ${meta?.kept} files, expires ${meta?.expiresAt}`);
check("import reports durable", r.durable === true && (r.durableFiles ?? 0) > 0, `${r.durableFiles} of ${r.files.length} files`);

const target = r.files.includes("package.json") ? "package.json" : r.files[0];
const before = await readImportedFileFrom(r.dir, target, OWNER);
check("owner reads before the wipe", before !== null && before.from === "disk", `${before?.text.length} bytes from ${before?.from}`);

await fs.rm(r.dir, { recursive: true, force: true });
const after = await readImportedFileFrom(r.dir, target, OWNER);
check("owner reads after losing local state", after !== null && after.text === before!.text, `${after?.text.length} bytes from ${after?.from}`);
check("that read came from storage, not disk", after?.from === "blob");

/* ---------- 2. the other side: everyone else is refused ---------- */
check("a different project is refused", (await readImportedFileFrom(r.dir, target, "proj_test_b")) === null);
check("no project is refused", (await readImportedFileFrom(r.dir, target, "")) === null);
check("a dir outside the imports root is refused", (await readImportedFileFrom("/etc", "passwd", OWNER)) === null);
check("a traversal path is refused", (await readImportedFileFrom(r.dir, "../../../../etc/passwd", OWNER)) === null);
check("an unknown import id is refused", (await readImportedFileFrom(path.join(dataRoot(), "imports", "imp_nosuchid"), "package.json", OWNER)) === null);

/* ---------- 3. the deny list: no secrets, keys or env files in storage ---------- */
const tmp = path.join(dataRoot(), "imports", "imp_secretcheck");
await fs.rm(tmp, { recursive: true, force: true });
await fs.mkdir(path.join(tmp, "config"), { recursive: true });
await fs.mkdir(path.join(tmp, ".git"), { recursive: true });
const files = [
  "index.js", ".env.example", ".env", ".env.local", "config/.npmrc", "config/.netrc", "config/.git-credentials",
  "config/id_rsa", "config/server.pem", "config/credentials.json", "config/service-account-prod.json", ".git/config",
  ".aws/credentials", "README.md",
];
for (const f of files) {
  const abs = path.join(tmp, f);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, `content of ${f}\n`);
}
const saved = await persistImport("imp_secretcheck", tmp, files, OWNER);
const stored = await get("imports/imp_secretcheck/bundle.json", { access: "private", useCache: false });
const body = JSON.parse(await new Response(stored.stream).text()) as { files: Record<string, string> };
const keptKeys = Object.keys(body.files).sort();
check("deny list keeps only ordinary files", JSON.stringify(keptKeys) === JSON.stringify([".env.example", "README.md", "index.js"]), keptKeys.join(", "));
check("deny list counted the rest as skipped", saved.skipped === files.length - 3, `kept ${saved.kept}, skipped ${saved.skipped}`);
console.log(`      ${NEVER_STORE_RULES.length} exclusion rules: ${NEVER_STORE_RULES.join("  ")}`);
check("secrets cannot be read back either", (await readImportedFileFrom(tmp, ".env.local", OWNER)) === null);
const projectSource = await readImportedFileFrom(tmp, ".env.local", OWNER, { includeSensitive: true });
check("explicit project Code import can preserve the user's sensitive source", projectSource?.text === "content of .env.local\n");

/* ---------- 4. cleanup rule ---------- */
const purged = await pruneImports(OWNER);
check("purge by owner removes the bundles", purged.removed >= 2, `${purged.removed} removed`);
check("purged import is unreadable afterwards", (await readImportedFileFrom(r.dir, target, OWNER)) === null);

console.log(fails ? `\nFAIL ${fails}` : "\nall checks pass");
process.exit(fails ? 1 : 0);
