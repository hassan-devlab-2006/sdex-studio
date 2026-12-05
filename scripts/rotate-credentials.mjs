/**
 * One-off credential rotation, run from the build box against the production blob store.
 *  1. delete the burned environment record and its machine record (owner key + agent token die with them)
 *  2. clear the share token on two projects so the next share mints a fresh one
 * Nothing is printed except counts and ids.
 */
import fs from "node:fs";
import crypto from "node:crypto";
import { list, put, del } from "@vercel/blob";

process.env.BLOB_READ_WRITE_TOKEN = fs.readFileSync("/home/sandbox/.blob-token", "utf8").trim();

const ENV_ID = "env_TTqKNTA_TZE";
const PROJECTS = ["p_jwSZyciSNnxa", "p_2gCW4Q0ao2Uq"];

const readBlob = async (pathname) => {
  const { blobs } = await list({ prefix: pathname, limit: 10 });
  const hit = blobs.find((b) => b.pathname === pathname);
  if (!hit) return null;
  const r = await fetch(hit.url);
  if (!r.ok) return null;
  return { url: hit.url, body: await r.text() };
};

// 1. environment + its machine
const env = await readBlob(`envs/${ENV_ID}.json`);
if (!env) {
  console.log("env record: already gone");
} else {
  const rec = JSON.parse(env.body);
  const machineId = rec.machineId;
  await del([env.url]);
  console.log("deleted envs/" + ENV_ID + ".json", "machine:", machineId);
  const m = await readBlob(`machines/${machineId}.json`);
  if (m) {
    await del([m.url]);
    console.log("deleted machines/" + machineId + ".json");
  } else {
    console.log("machine record not in blob (memory only):", machineId);
  }
}

// 2. share tokens: empty string means shareTokenFor mints a new one on next use
for (const pid of PROJECTS) {
  const p = await readBlob(`projects/${pid}.json`);
  if (!p) {
    console.log(pid, "not found in blob");
    continue;
  }
  const rec = JSON.parse(p.body);
  const had = rec.share ? "yes" : "no";
  rec.share = "";
  await put(`projects/${pid}.json`, JSON.stringify(rec), { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
  console.log(pid, "share token cleared (had token:", had + ")");
}
console.log("rotation done", crypto.randomBytes(4).toString("hex"));
