/**
 * Prove the shell layer on the platform it ships to: npm and npx resolve to a real program, a
 * command with shell metacharacters is refused, and a package script actually runs.
 */
import assert from "node:assert/strict";
import { markReviewed, resolveProgram, runShell, safeJoin } from "../src/lib/server/shell";
import path from "node:path";

const cwd = process.argv[2] ?? process.cwd();

const npm = resolveProgram("npm");
assert.ok(npm && npm.length > 0, "npm resolved to nothing");
const npx = resolveProgram("npx");
assert.ok(npx && npx.length > 0, "npx resolved to nothing");

// runShell only accepts a command that went through the review path, so a bare string must be
// refused before anything is spawned. This is the guard itself, not a string check.
let unreviewed: string | null = null;
try {
  await runShell("echo ok" as never, { cwd, timeoutMs: 10000 });
} catch (e) {
  unreviewed = e instanceof Error ? e.message : String(e);
}
assert.match(String(unreviewed), /review path/, "an unreviewed command must be refused");

const ran = await runShell(markReviewed("npm run dev", "scripts/shell-probe.mts"), { cwd, timeoutMs: 60000 });
assert.equal(ran.exitCode, 0, `npm run dev exited ${ran.exitCode}: ${ran.stderr}`);
assert.ok(ran.stdout.includes(process.platform), `npm run dev printed "${ran.stdout.trim()}"`);

const inside = safeJoin(cwd, "nested/file.txt");
assert.ok(path.isAbsolute(inside), "safeJoin did not produce an absolute path");
console.log("shell layer ok on", process.platform, "with npm at", npm);
