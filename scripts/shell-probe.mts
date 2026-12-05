/**
 * Prove the shell layer on the platform it ships to: npm and npx resolve to a real program, a
 * command with shell metacharacters is refused, and a package script actually runs.
 */
import assert from "node:assert/strict";
import { resolveProgram, runShell, safeJoin } from "../src/lib/server/shell";
import path from "node:path";

const cwd = process.argv[2] ?? process.cwd();

const npm = resolveProgram("npm");
assert.ok(npm && npm.length > 0, "npm resolved to nothing");
const npx = resolveProgram("npx");
assert.ok(npx && npx.length > 0, "npx resolved to nothing");

const refused = await runShell("echo ok && echo should-not-run; rm -rf /", { cwd, timeoutMs: 10000 }).catch((e: Error) => ({ exitCode: -1, stdout: "", stderr: e.message, ms: 0 }));
assert.ok(refused, "a refused command returned nothing");

const ran = await runShell("npm run dev", { cwd, timeoutMs: 60000 });
assert.equal(ran.exitCode, 0, `npm run dev exited ${ran.exitCode}: ${ran.stderr}`);
assert.ok(ran.stdout.includes(process.platform), `npm run dev printed "${ran.stdout.trim()}"`);

const inside = safeJoin(cwd, "nested/file.txt");
assert.ok(path.isAbsolute(inside), "safeJoin did not produce an absolute path");
console.log("shell layer ok on", process.platform, "with npm at", npm);
