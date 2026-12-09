import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { killManagedTree, startDetached } from "../src/lib/server/shell";
import { prepareProjectPreviewFiles, startProjectPreview, stopProjectPreview } from "../src/lib/server/projectPreview";

const files = [
  {
    path: "package.json",
    content: JSON.stringify({ name: "sdex-preview-test", private: true, scripts: { dev: "node server.js" } }),
  },
  {
    path: "server.js",
    content: [
      'const http = require("node:http");',
      'const port = Number(process.env.PORT || 3000);',
      'http.createServer((_req, res) => { res.writeHead(200, { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY", "content-security-policy": "default-src \'self\'; frame-ancestors \'none\'" }); res.end("<h1>LIVE_SOURCE_PREVIEW_OK</h1>"); }).listen(port, "127.0.0.1");',
    ].join("\n"),
  },
];

assert.throws(
  () => prepareProjectPreviewFiles([{ path: "../outside.js", content: "no" }, ...files]),
  /path is invalid|leaves the project folder/i,
  "preview must reject path traversal",
);
assert.throws(
  () => prepareProjectPreviewFiles([{ path: "package.json", content: "{}" }]),
  /scripts\.dev/i,
  "preview must require an explicit development command",
);
assert.equal(prepareProjectPreviewFiles(files).files.length, 2);

const id = crypto.randomBytes(16).toString("hex");
const previewRoot = path.join(os.tmpdir(), "sdex-project-previews");
const editorDir = await fs.mkdtemp(path.join(os.tmpdir(), "sdex-preview-editor-test-"));
const editorPort = await new Promise<number>((resolve, reject) => {
  const server = net.createServer();
  server.once("error", reject);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    if (!address || typeof address === "string") return reject(new Error("No editor fixture port available"));
    server.close((error) => error ? reject(error) : resolve(address.port));
  });
});
const editor = startDetached([process.execPath, "-e", `require("node:http").createServer((_q,r)=>r.end("EDITOR_STILL_RUNNING")).listen(${editorPort},"127.0.0.1")`], {
  cwd: editorDir,
  logFile: path.join(editorDir, "editor.log"),
});
const editorUrl = `http://127.0.0.1:${editorPort}`;
const studioUrl = "http://127.0.0.1:3100/";
const studioWasRunning = await fetch(studioUrl, { signal: AbortSignal.timeout(1500) }).then((response) => response.ok, () => false);
async function assertEditorStillRunning(): Promise<void> {
  const response = await fetch(editorUrl, { signal: AbortSignal.timeout(1500) });
  assert.equal(await response.text(), "EDITOR_STILL_RUNNING", "stopping a preview must not terminate the editor server");
  if (studioWasRunning) {
    const studio = await fetch(studioUrl, { signal: AbortSignal.timeout(2500) });
    assert.ok(studio.ok, "stopping a preview must not terminate the running SDEX Studio server");
  }
}

try {
  for (let attempt = 0; attempt < 40; attempt++) {
    try { await assertEditorStillRunning(); break; }
    catch (error) { if (attempt === 39) throw error; await new Promise((resolve) => setTimeout(resolve, 100)); }
  }
  const started = await startProjectPreview(id, files, new Request("http://127.0.0.1/api/v1/project-previews/test"));
  assert.equal(started.runtime, "local", "the local test runner should not call a hosted sandbox");
  const response = await fetch(started.url, { signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /LIVE_SOURCE_PREVIEW_OK/, "the preview should show the app generated from the submitted source");
  assert.equal(response.headers.get("x-frame-options"), null, "only the temporary preview may relax the project's frame denial");
  assert.match(response.headers.get("content-security-policy") ?? "", /default-src 'self'/, "the project's other CSP directives must remain intact");
  assert.match(response.headers.get("content-security-policy") ?? "", /frame-ancestors http:\/\/127\.0\.0\.1(?:;|$)/, "only the requesting editor may frame this preview");
  const request = new Request("http://127.0.0.1/api/v1/project-previews/test");
  const [first, second] = await Promise.all([startProjectPreview(id, files, request), startProjectPreview(id, files, request)]);
  assert.notEqual(first.url, second.url);
  await assert.rejects(() => fetch(first.url, { signal: AbortSignal.timeout(1000) }), "an overlapping restart must stop its previous proxy");
  assert.equal((await fetch(second.url)).status, 200);
  const stopped = await stopProjectPreview(id);
  assert.equal(stopped.stopped, true, "the explicit stop action should terminate the temporary server");
  await assert.rejects(() => fetch(second.url, { signal: AbortSignal.timeout(1000) }), "stop must also terminate the preview proxy");
  assert.equal(await stopProjectPreview(id).then((result) => result.stopped), false, "repeated stop is harmless after cleanup");
  await assertEditorStillRunning();

  for (let attempt = 0; attempt < 4; attempt++) {
    const repeatedId = crypto.randomBytes(16).toString("hex");
    const run = await startProjectPreview(repeatedId, files, request);
    assert.equal((await fetch(run.url)).status, 200, `repeat ${attempt + 1} should start cleanly`);
    assert.equal((await stopProjectPreview(repeatedId)).stopped, true, `repeat ${attempt + 1} should stop cleanly`);
    assert.equal((await stopProjectPreview(repeatedId)).stopped, false, "a second stop should stay idempotent");
    await assert.rejects(() => fetch(run.url, { signal: AbortSignal.timeout(1000) }));
    await assertEditorStillRunning();
    assert.equal(await fs.stat(path.join(previewRoot, repeatedId)).then(() => true, () => false), false, "closed previews must remove their temporary folder");
  }

  const failedId = crypto.randomBytes(16).toString("hex");
  const failingFiles = [
    { path: "package.json", content: JSON.stringify({ name: "sdex-preview-fails-fast", private: true, scripts: { dev: "node -e 'process.exit(23)'" } }) },
  ];
  await assert.rejects(() => startProjectPreview(failedId, failingFiles, request), /did not become ready/i, "a server that exits at startup should fail promptly");
  assert.equal(await fs.stat(path.join(previewRoot, failedId)).then(() => true, () => false), false, "failed starts must remove their temporary folder");
  await assertEditorStillRunning();

  const orphanId = crypto.randomBytes(16).toString("hex");
  const orphanDir = path.join(previewRoot, orphanId);
  await fs.mkdir(orphanDir, { recursive: true });
  const staleTime = new Date(Date.now() - 10 * 60 * 1000);
  await fs.utimes(orphanDir, staleTime, staleTime);
  const { sweepLocalProjectPreviews } = await import("../src/lib/server/projectPreview");
  await sweepLocalProjectPreviews();
  assert.equal(await fs.stat(orphanDir).then(() => true, () => false), false, "an abandoned install directory should be swept after interruption");
  await assertEditorStillRunning();
  console.log("PASS source preview: framing, concurrent restart, 4 repeated stop cycles, editor isolation, failure cleanup, orphan cleanup");
} finally {
  await stopProjectPreview(id);
  killManagedTree(editor, editorDir);
  await fs.rm(editorDir, { recursive: true, force: true });
}
