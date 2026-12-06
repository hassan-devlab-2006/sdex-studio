import fs from "node:fs/promises";
import path from "node:path";
import { importRepo, readImportedFileById } from "../src/lib/server/importProject";
import { dataRoot } from "../src/lib/server/dataDir";

const url = process.argv[2] ?? "https://github.com/sindresorhus/is-plain-obj";
const r = await importRepo(url);
if (!r.ok) { console.log("IMPORT FAILED", r.failure, r.message); process.exit(1); }
console.log("imported", r.name, "files", r.files.length, "durable", r.durable, "kept", r.durableFiles);
const target = r.files.find((f) => f === "package.json") ?? r.files[0];
const before = await readImportedFileById(r.dir, target);
console.log("read before wipe:", before === null ? "NULL" : before.length + " bytes");

// A cold start: the clone directory is gone, the durable store is not.
await fs.rm(r.dir, { recursive: true, force: true });
console.log("clone dir exists after wipe:", await fs.stat(r.dir).then(() => true, () => false));
const after = await readImportedFileById(r.dir, target);
console.log("read after wipe:", after === null ? "NULL" : after.length + " bytes", "identical:", after === before);
console.log("clone dir restored:", await fs.stat(r.dir).then(() => true, () => false));

// Guards.
console.log("path traversal refused:", (await readImportedFileById(r.dir, "../../../../etc/passwd")) === null);
console.log("dir outside imports refused:", (await readImportedFileById("/etc", "passwd")) === null);
console.log("unknown import id refused:", (await readImportedFileById(path.join(dataRoot(), "imports", "imp_doesnotexist"), "package.json")) === null);
const ok = before !== null && after === before;
console.log(ok ? "PASS" : "FAIL");
process.exit(ok ? 0 : 1);
