import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import { openEditor } from "../open_editor.mjs";

const base = process.env.BASE ?? "http://127.0.0.1:3100";
const executablePath = process.env.CHROME_BIN ?? "/usr/bin/google-chrome";
const browser = await puppeteer.launch({ executablePath, headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
const [viewportWidth, viewportHeight] = (process.env.VIEWPORT ?? "1600x1000").split("x").map(Number);
await page.setViewport({ width: viewportWidth, height: viewportHeight });
const errors = [];
const httpErrors = [];
page.on("response", (response) => {
  if (response.status() >= 400 && !/favicon|manifest\.webmanifest/i.test(response.url())) {
    httpErrors.push(`${response.status()} ${response.url()}`);
  }
});
page.on("pageerror", (error) => errors.push(String(error)));
page.on("console", (message) => {
  if (message.type() === "error" && !/favicon|Manifest/.test(message.text())) errors.push(message.text());
});
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  assert.equal(await openEditor(page, base), true, "the editor should open with the Claude new-chat template");
  await page.waitForSelector(".forge-canvas-root", { timeout: 20_000 });
  await page.click('[data-testid="try-toggle"]');
  await sleep(250);

  const clickNode = (label) => page.evaluate((wanted) => {
    const root = document.querySelector(".forge-canvas-root");
    const node = root && [...root.querySelectorAll("[data-forge-id]")].find((entry) => entry.textContent.trim() === wanted && entry.offsetParent);
    if (!node) return false;
    node.click();
    return true;
  }, label);
  const snapshot = () => page.evaluate(() => {
    const root = document.querySelector(".forge-canvas-root");
    return {
      exists: Boolean(root),
      nodes: root?.querySelectorAll("[data-forge-id]").length ?? 0,
      text: root?.innerText ?? "",
    };
  });

  assert.equal(await clickNode("Dark mode toggle"), true, "the rc=0 recent should be clickable");
  await sleep(400);
  const rc0 = await snapshot();
  assert.equal(rc0.exists, true, "the canvas should stay mounted on rc=0");
  assert.match(rc0.text, /Add a dark\/light toggle/, "the first conversation should render");
  assert.match(rc0.text, /theme-provider\.tsx/, "the conditional artifact should render");

  assert.equal(await clickNode("Quarterly revenue"), true, "a different recent should be clickable");
  await sleep(400);
  const rc1 = await snapshot();
  assert.equal(rc1.exists, true, "the canvas should stay mounted on another rc value");
  assert.match(rc1.text, /Quarterly revenue/);
  assert.doesNotMatch(rc1.text, /Add a dark\/light toggle/);

  assert.equal(await clickNode("Dark mode toggle"), true, "the initial conversation should be reachable again");
  await sleep(400);
  const rc0Again = await snapshot();
  assert.equal(rc0Again.exists, true);
  assert.match(rc0Again.text, /Add a dark\/light toggle/);
  assert.ok(rc0Again.nodes > 50, `expected the conversation tree to render, got ${rc0Again.nodes} visible nodes`);
  assert.equal(await page.$eval('[data-testid="save-state"]', (element) => element.getAttribute("role")), "status");
  assert.equal(await page.$eval('[data-testid="save-state"]', (element) => element.getAttribute("aria-live")), "polite");
  await page.click('[data-testid="header-preview-btn"]');
  await page.waitForSelector('[data-testid="preview-design-tab"]', { visible: true, timeout: 10_000 });
  await page.click('[aria-label="Close preview and return to the editor (Escape)"]');
  await page.waitForSelector(".forge-canvas-root", { visible: true, timeout: 10_000 });
  await page.click('[data-testid="import-project"]');
  await page.waitForSelector('[data-testid="import-template"]', { visible: true, timeout: 10_000 });
  await page.$eval('[data-testid="import-template"]', (input) => {
    window.__sdexTemplateTextRead = false;
    const oversized = new File([new Uint8Array(20_000_001)], "oversized-template.json", { type: "application/json" });
    oversized.text = async () => { window.__sdexTemplateTextRead = true; return "{}"; };
    const transfer = new DataTransfer();
    transfer.items.add(oversized);
    input.files = transfer.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForSelector('[data-testid="import-template-error"]', { visible: true, timeout: 10_000 });
  assert.match(await page.$eval('[data-testid="import-template-error"]', (element) => element.textContent), /too large/);
  assert.equal(await page.evaluate(() => window.__sdexTemplateTextRead), false, "oversized template is rejected before File.text() reads it");
  assert.deepEqual(httpErrors, [], `browser HTTP errors: ${httpErrors.join(" | ")}`);
  assert.deepEqual(errors, [], `browser errors: ${errors.join(" | ")}`);

  console.log(`PASS preview conditions: rc=0 (${rc0.nodes} nodes) → rc=1 (${rc1.nodes} nodes) → rc=0 (${rc0Again.nodes} nodes); no browser errors`);
} finally {
  await browser.close();
}
