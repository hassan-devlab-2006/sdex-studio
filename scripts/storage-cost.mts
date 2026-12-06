/**
 * What one real workload costs in storage operations, measured by storageOps() rather than estimated.
 * Runs on the in-memory backend, so it needs no credentials and no network: the operation counts are the
 * same the app makes against any backend, because they are counted in the storage interface.
 */
import fs from "node:fs";
import path from "node:path";
import { composeSite } from "../src/lib/ast/compose-sections";
import { dataRoot } from "../src/lib/server/dataDir";

process.env.STORAGE_BACKEND = "memory";
const { storageOps } = await import("../src/lib/server/storage");
const store = await import("../src/lib/server/store");

const rows: { step: string; ops: string; total: number }[] = [];
const mark = (step: string) => {
  const o = storageOps();
  rows.push({ step, ops: `put ${o.put} get ${o.get} del ${o.del} list ${o.list}`, total: o.total });
  return o.total;
};
const coldInstance = () => { try { fs.rmSync(path.join(dataRoot(), "api-store.json")); } catch { /* first run */ } };

const { ast } = composeSite({ name: "Salt & Ember", description: "a wood-fired restaurant in Hurghada" } as never);
const owner = "client-test";

coldInstance();
mark("start");

const created = await store.createProject(store.newId("p"), "Salt & Ember", ast, owner);
const afterCreate = mark("create_project (awaited write)");
console.log("project record bytes:", JSON.stringify(ast).length);

for (let i = 0; i < 40; i++) {
  store.writeProject(created.project.id, (p) => { p.name = `Salt & Ember ${i}`; p.ast = { ...p.ast }; });
}
const afterEdits = mark("40 edits (one agent run), before flush");
await store.flushProject(created.project.id);
const afterFlush = mark("after the flush");

coldInstance();
await store.hydrate(created.project.id);
const loaded = store.getProject(created.project.id);
const afterRead = mark("cold read: hydrate + getProject");

store.saveVersion?.(created.project.id, "v1");
const afterVersion = mark("save_version");

console.log(JSON.stringify(rows, null, 1));
console.log(JSON.stringify({
  "create": afterCreate,
  "40 edits, no flush": afterEdits - afterCreate,
  "the flush itself": afterFlush - afterEdits,
  "cold read": afterRead - afterFlush,
  "save_version": afterVersion - afterRead,
  "tree loaded": Boolean(loaded?.ast),
}, null, 1));
