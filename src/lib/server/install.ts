import crypto from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Things that belong to this installation rather than to a person: the token the app presents on its
 * own API calls, and the secret that signs OAuth tokens. Both are made once, kept in an owner-only
 * file under .forge-data, and read again on the next start so a restart does not invalidate them.
 */

const DIR = path.join(process.env.VERCEL ? "/tmp" : process.cwd(), ".forge-data");

const cache = new Map<string, string>();

async function readOrCreate(name: string, bytes = 32): Promise<string> {
  const hit = cache.get(name);
  if (hit) return hit;
  const file = path.join(DIR, name);
  try {
    const value = (await fs.readFile(file, "utf8")).trim();
    if (value.length >= 16) {
      cache.set(name, value);
      return value;
    }
  } catch {
    // first start: fall through and make one
  }
  const value = crypto.randomBytes(bytes).toString("hex");
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(file, value, { mode: 0o600 });
  cache.set(name, value);
  return value;
}

/** The token the app puts on every one of its own API requests. */
export function installToken(): Promise<string> {
  return readOrCreate("install-token");
}

/** The secret OAuth tokens are signed with, when no environment secret was configured. */
export function installSecret(): Promise<string> {
  return readOrCreate("install-secret");
}

/** The same secret, for the code paths that sign at module load and cannot wait for a promise. */
export function installSecretSync(): string {
  const hit = cache.get("install-secret");
  if (hit) return hit;
  const file = path.join(DIR, "install-secret");
  try {
    const value = readFileSync(file, "utf8").trim();
    if (value.length >= 16) {
      cache.set("install-secret", value);
      return value;
    }
  } catch {
    // first start: fall through and make one
  }
  const value = crypto.randomBytes(32).toString("hex");
  mkdirSync(DIR, { recursive: true });
  writeFileSync(file, value, { mode: 0o600 });
  cache.set("install-secret", value);
  return value;
}
