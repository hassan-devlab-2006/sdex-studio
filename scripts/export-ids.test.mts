/**
 * The canvas ids never leave the app.
 *
 * They exist so a click can find the node that drew an element, which is a fact about the running
 * studio and not about the person's project. Every export leaves through getExportFiles, so this checks
 * the real export path end to end: a seeded project and a folder-bound one, every file, no attribute
 * anywhere. Then it proves stripping is the exact inverse of injecting, so what comes out is byte for
 * byte the code that was there before the ids went in - and finally parses it, to catch a strip that
 * removes an attribute and damages the tag around it.
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { seedProjects } from "../src/lib/ast/seed";
import { getExportFiles } from "../src/lib/codegen/export-cache";
import { getProjectExportFiles } from "../src/lib/codegen/code-overrides";
import { SDEX_ID_ATTR, sdexIdFor, stripSdexIds } from "../src/lib/linked/ids";

let passed = 0;
const t = async (name: string, fn: () => Promise<void> | void) => {
  await fn();
  passed += 1;
  console.log("ok  ", name);
};

/** The instrument pass, as text: every opening tag gets the id its file and position derive. */
function inject(source: string, filePath: string): string {
  return source.replace(/<([a-zA-Z][a-zA-Z0-9.]*)(\s|>)/g, (_match, tag: string, tail: string) =>
    `<${tag} ${SDEX_ID_ATTR}="${sdexIdFor(filePath, `element:${tag}`)}"${tail}`);
}

/** Parsing needs a real JSX parser; if this tree has none installed, the check says so instead of passing. */
async function parseErrors(files: { path: string; content: string }[]): Promise<string[] | null> {
  let parser: { parse: (code: string, options: Record<string, unknown>) => unknown } | null = null;
  try {
    parser = (await import("@babel/parser")) as unknown as typeof parser;
  } catch {
    return null;
  }
  const failures: string[] = [];
  for (const file of files) {
    const extension = file.path.split(".").at(-1)?.toLowerCase() ?? "";
    if (extension === "json") {
      try {
        JSON.parse(file.content);
      } catch (error) {
        failures.push(`${file.path}: ${(error as Error).message}`);
      }
      continue;
    }
    if (!["tsx", "ts", "jsx", "js"].includes(extension)) continue;
    try {
      parser!.parse(file.content, {
        sourceType: "module",
        plugins: ["typescript", "jsx"],
      });
    } catch (error) {
      failures.push(`${file.path}: ${(error as Error).message.split("\n")[0]}`);
    }
  }
  return failures;
}

const project = seedProjects()[0];
const exported = getExportFiles(project);
const tsxFile = exported.find((file) => file.path.endsWith(".tsx"));
assert.ok(tsxFile, "the seed project should export a tsx file");

await t("a seeded project exports nothing that carries an id", () => {
  assert.ok(exported.length > 3);
  for (const file of exported) assert.doesNotMatch(file.content, /data-sdex-id/, file.path);
});

await t("a project bound to a folder exports the same way", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "sdex-export-"));
  const bound = { ...project, folderPath: root };
  for (const file of getExportFiles(bound)) assert.doesNotMatch(file.content, /data-sdex-id/, file.path);
  fs.rmSync(root, { recursive: true, force: true });
});

await t("ids put in by the instrument pass come straight back out, byte for byte", () => {
  const instrumented = inject(tsxFile!.content, tsxFile!.path);
  assert.match(instrumented, /data-sdex-id/, "the fixture has to actually carry an id");
  assert.equal(stripSdexIds(instrumented), tsxFile!.content);
});

await t("a pasted file that came from the running app is cleaned on the way out", () => {
  const pasted = inject(tsxFile!.content, tsxFile!.path).replace(/sd_[a-z0-9]+/g, "sd_pasted");
  const files = getProjectExportFiles(project, { [tsxFile!.path]: pasted });
  for (const file of files) assert.doesNotMatch(file.content, /data-sdex-id/, file.path);
  const written = files.find((file) => file.path === tsxFile!.path);
  assert.equal(written?.content, tsxFile!.content);
});

const parseFailures = await parseErrors(exported.map((file) => ({ path: file.path, content: file.content })));
if (parseFailures === null) {
  console.log("skip  every exported file parses - no JSX parser installed in this tree (@babel/parser)");
} else {
  await t("every exported file parses", () => {
    assert.deepEqual(parseFailures, []);
  });
}

console.log(`\n${passed} checks passed`);
