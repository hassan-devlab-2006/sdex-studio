import assert from "node:assert/strict";
import puppeteer, { type BrowserContext, type Page } from "puppeteer-core";
import ts from "typescript";
import { buildTemplate } from "../src/lib/ast/templates";
import type { ForgeProject, ForgeNode } from "../src/lib/ast/types";
import { getExportFiles } from "../src/lib/codegen/export-cache";
import { deleteSession } from "../src/lib/server/sessions";

const base = process.env.BASE ?? "http://127.0.0.1:3100";
const screenshotPath = process.env.E2E_SCREENSHOT;
const canvasScreenshotPath = process.env.E2E_CANVAS_SCREENSHOT;
const token = `real-analytics-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const browserSession = `e2e_${token}`;
const serverSession = `c_e2e_${token}`;
const projectId = `project-${token}`;
const projectName = "Northwind Analytics Dashboard";
const newHeading = "Performance overview";
const templateAst = buildTemplate("tpl_analytics");
assert.ok(templateAst, "SDEX must provide its built-in Analytics dashboard template");
const project: ForgeProject = { id: projectId, name: projectName, ast: templateAst };
const generated = getExportFiles(project);
const bodyFile = generated.find((file) => file.path === "components/Body.tsx");
assert.ok(bodyFile, "the real Analytics template must generate the Body component");

function jsxId(node: ts.JsxElement | ts.JsxSelfClosingElement, source: ts.SourceFile): string | null {
  const opening = ts.isJsxElement(node) ? node.openingElement : node;
  const attribute = opening.attributes.properties.find((item): item is ts.JsxAttribute =>
    ts.isJsxAttribute(item) && item.name.getText(source) === "data-forge-id",
  );
  return attribute?.initializer && ts.isStringLiteral(attribute.initializer) ? attribute.initializer.text : null;
}
function findJsxById(source: ts.SourceFile, id: string): ts.JsxElement | ts.JsxSelfClosingElement {
  let found: ts.JsxElement | ts.JsxSelfClosingElement | null = null;
  const visit = (node: ts.Node) => {
    if ((ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) && jsxId(node, source) === id) found = node;
    node.forEachChild(visit);
  };
  visit(source);
  assert.ok(found, `generated Analytics source must contain ${id}`);
  return found!;
}
function reorderAndDeleteMetric(sourceText: string): string {
  const source = ts.createSourceFile("Body.tsx", sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const parent = findJsxById(source, "row_t038");
  assert.ok(ts.isJsxElement(parent), "KPI row must be a normal JSX element");
  const cards = parent.children.filter((child): child is ts.JsxElement | ts.JsxSelfClosingElement =>
    ts.isJsxElement(child) || ts.isJsxSelfClosingElement(child),
  );
  assert.deepEqual(cards.map((card) => jsxId(card, source)), ["card_t025", "card_t029", "card_t033", "card_t037"], "the live KPI row should start with four real metric cards");
  const first = cards[0]!;
  const second = cards[1]!;
  const separator = sourceText.slice(first.end, second.getStart(source));
  assert.match(separator, /^\s+$/, "KPI cards should be separated only by JSX formatting whitespace");
  const start = first.getStart(source);
  const end = cards[cards.length - 1]!.getEnd();
  const retained = [cards[1]!, cards[0]!, cards[2]!];
  const changed = sourceText.slice(0, start)
    + retained.map((card) => sourceText.slice(card.getStart(source), card.getEnd())).join(separator)
    + sourceText.slice(end);
  const headingCount = changed.split(">Overview</h1>").length - 1;
  assert.equal(headingCount, 1, "the template's Body file should contain one Overview heading");
  const withHeading = changed.replace(">Overview</h1>", `>${newHeading}</h1>`);
  const firstActive = withHeading.indexOf('data-forge-id="card_t029"');
  const secondRevenue = withHeading.indexOf('data-forge-id="card_t025"');
  assert.ok(firstActive >= 0 && secondRevenue > firstActive, "the Active users KPI should precede Revenue in the edited source");
  assert.ok(!withHeading.includes('data-forge-id="card_t037"'), "the Avg. order KPI should be absent from the edited source");
  return withHeading;
}
const editedBodySource = reorderAndDeleteMetric(bodyFile.content);

async function apiRequest(page: Page, path: string, options: RequestInit = {}) {
  return page.evaluate(async ({ requestPath, requestOptions }) => {
    const cookieToken = document.cookie.match(/(?:^|;\s*)forge_token=([^;]+)/)?.[1] ?? "";
    const response = await fetch(requestPath, {
      ...requestOptions,
      cache: "no-store",
      headers: { ...(requestOptions.headers ?? {}), "x-forge-token": cookieToken },
    });
    return { ok: response.ok, status: response.status, body: await response.json() };
  }, { requestPath: path, requestOptions: options });
}
async function replaceEditor(page: Page, content: string, visibleText = newHeading) {
  const editor = await page.waitForSelector(".cm-content", { timeout: 10_000 });
  await editor!.click();
  await page.keyboard.down("Control");
  await page.keyboard.press("A");
  await page.keyboard.up("Control");
  const cdp = await page.createCDPSession();
  await cdp.send("Input.insertText", { text: content });
  await cdp.detach();
  await page.waitForFunction((text) => document.querySelector(".cm-content")?.innerText.includes(text), { timeout: 10_000 }, visibleText);
}
async function openBodyFile(page: Page) {
  const file = '[data-testid="code-file"][data-file-path="components/Body.tsx"]';
  await page.waitForSelector(file, { timeout: 10_000 });
  await page.click(file);
  await page.waitForFunction(() => document.querySelector(".cm-content")?.innerText.includes("data-forge-id=\"row_t038\""), { timeout: 10_000 });
}

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_BIN ?? "/usr/bin/chromium", headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
let freshContext: BrowserContext | null = null;
let freshPage: Page | null = null;
await page.setViewport({ width: 1600, height: 1000 });
const errors: string[] = [];
const httpErrors: string[] = [];
page.on("pageerror", (error) => errors.push(String(error)));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
page.on("response", (response) => { if (response.status() >= 400) httpErrors.push(`${response.status()} ${response.url()}`); });
try {
  await page.goto(`${base}/api/v1/health?token=1`, { waitUntil: "networkidle2", timeout: 30_000 });
  await page.evaluate(({ session, stored }) => {
    localStorage.setItem("forge.session", session);
    localStorage.setItem(`forge.${session}.projects.v1.session`, stored);
    localStorage.setItem(`forge.${session}.notice.v2`, "e2e");
  }, { session: browserSession, stored: serverSession });
  const before = await apiRequest(page, `/api/v1/sync?session=${encodeURIComponent(serverSession)}`);
  assert.equal(before.ok, true);
  assert.equal(before.body.none, true, "the isolated test session should start empty");
  const seed = await apiRequest(page, "/api/v1/sync", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ session: serverSession, projects: [project], ui: { activeProjectId: projectId, openIds: [projectId], home: false }, rev: null }),
  });
  assert.equal(seed.ok, true, `could not seed the separate SDEX template project: ${seed.status}`);

  await page.goto(`${base}/`, { waitUntil: "networkidle2", timeout: 60_000 });
  if (await page.$('[data-testid="entry-name"]')) {
    await page.type('[data-testid="entry-name"]', "E2E");
    await page.click('[data-testid="entry-start"]');
    await page.waitForSelector('[data-testid="entry"]', { hidden: true, timeout: 10_000 });
  }
  await page.evaluate(() => {
    const dialog = [...document.querySelectorAll('[role="dialog"]')].find((node) =>
      [...node.querySelectorAll("button")].some((button) => (button.textContent ?? "").trim() === "Start building"),
    );
    [...(dialog?.querySelectorAll("button") ?? [])].find((button) => (button.textContent ?? "").trim() === "Start building")?.click();
  });
  await page.waitForSelector('[data-testid="code-btn"]', { timeout: 30_000 });
  await page.waitForSelector(".forge-canvas-root", { timeout: 20_000 });
  assert.match(await page.$eval('[data-testid="title-project"]', (node) => node.textContent ?? ""), /Northwind Analytics Dashboard/);
  assert.ok((await page.$eval(".forge-canvas-root", (root) => root.textContent ?? "")).includes("Northwind"), "the actual template's Northwind branding should be visible on Canvas");

  await page.click('[data-testid="code-btn"]');
  await page.waitForSelector('[data-testid="project-code-panel"]', { timeout: 10_000 });
  const tree = await page.evaluate(() => ({
    folders: [...document.querySelectorAll('[data-testid="code-folder"]')].map((node) => node.getAttribute("data-folder-path")),
    files: [...document.querySelectorAll('[data-testid="code-file"]')].map((node) => node.getAttribute("data-file-path")),
  }));
  assert.ok(["app", "components", "lib"].every((folder) => tree.folders.includes(folder)), `actual template folders missing: ${JSON.stringify(tree.folders)}`);
  assert.ok(["app/page.tsx", "app/layout.tsx", "app/globals.css", "components/Body.tsx", "components/TopBar.tsx", "lib/tokens.ts", "package.json", "README.md", "tsconfig.json", "next.config.mjs", ".gitignore"].every((file) => tree.files.includes(file)), `full template source tree is incomplete: ${JSON.stringify(tree.files)}`);
  await page.click('[data-testid="code-folder"][data-folder-path="components"]');
  await page.waitForFunction(() => !document.querySelector('[data-testid="code-file"][data-file-path="components/Body.tsx"]'), { timeout: 5_000 });
  await page.click('[data-testid="code-folder"][data-folder-path="components"]');
  await openBodyFile(page);
  const currentBody = await page.$eval(".cm-content", (node) => node.innerText);
  assert.ok(currentBody.includes("Avg. order") && currentBody.includes("Revenue"), "the actual dashboard component should show its existing KPI source");
  await replaceEditor(page, editedBodySource);
  await page.click('[data-testid="code-sync-to-canvas"]');
  await page.waitForSelector('[data-testid="code-sync-status"]', { timeout: 10_000 });
  const syncStatus = await page.$eval('[data-testid="code-sync-status"]', (node) => node.textContent ?? "");
  assert.match(syncStatus, /updated in Design/, `real template edits should sync; status: ${syncStatus}`);
  assert.ok(syncStatus.startsWith("2 blocks updated"), `the heading and KPI-row structure should be counted: ${syncStatus}`);
  await page.click('button[aria-label="Close code"]');
  await page.waitForFunction((text) => [...document.querySelectorAll(".forge-canvas-root")].some((root) => root.textContent?.includes(text)), { timeout: 15_000 }, newHeading);
  await page.waitForFunction(() => {
    const row = document.querySelector('[data-forge-id="row_t038"]');
    const ids = [...(row?.querySelectorAll(":scope > [data-forge-id]") ?? [])].map((node) => node.getAttribute("data-forge-id"));
    return ids.join("|") === "card_t029|card_t025|card_t033";
  }, { timeout: 10_000 });
  assert.ok(!(await page.$eval(".forge-canvas-root", (root) => root.textContent ?? "")).includes("Avg. order"), "the removed KPI should disappear from the real Canvas");

  await page.click('[data-testid="save-btn"]');
  await page.waitForFunction(() => /Saved/.test(document.querySelector('[data-testid="save-btn"]')?.innerText ?? ""), { timeout: 15_000 });
  await page.click('[data-testid="code-btn"]');
  await page.waitForSelector('[data-testid="project-code-panel"]', { timeout: 10_000 });
  await page.click('[data-testid="code-file"][data-file-path="app/page.tsx"]');
  await page.waitForFunction(() => (document.querySelector(".cm-content")?.innerText.length ?? 0) > 20, { timeout: 10_000 });
  const pageSource = await page.$eval(".cm-content", (node) => node.textContent ?? node.innerText);
  await replaceEditor(page, `${pageSource}\n// SERVER_PERSISTED_EXISTING_FILE\n`, "SERVER_PERSISTED_EXISTING_FILE");
  await page.evaluate(() => { window.prompt = () => "components/ServerOnly.tsx"; });
  await page.click('[data-testid="code-add-file"]');
  await page.waitForSelector('[data-testid="code-file"][data-file-path="components/ServerOnly.tsx"]', { timeout: 10_000 });
  const newFileSource = 'export const serverOnlyNotice = "RESTORED_FROM_SERVER";\n';
  await replaceEditor(page, newFileSource, "RESTORED_FROM_SERVER");
  await page.click('button[aria-label="Close code"]');
  await page.waitForSelector('[data-testid="project-code-panel"]', { hidden: true, timeout: 10_000 });
  await page.click('[data-testid="save-btn"]');
  await page.waitForFunction(() => /Saved/.test(document.querySelector('[data-testid="save-btn"]')?.innerText ?? ""), { timeout: 15_000 });
  await page.reload({ waitUntil: "networkidle2", timeout: 60_000 });
  await page.waitForSelector(".forge-canvas-root", { timeout: 20_000 });
  await page.waitForFunction((text) => [...document.querySelectorAll(".forge-canvas-root")].some((root) => root.textContent?.includes(text)), { timeout: 15_000 }, newHeading);
  const saved = await apiRequest(page, `/api/v1/sync?session=${encodeURIComponent(serverSession)}`);
  assert.equal(saved.ok, true, `saved template session GET returned ${saved.status}`);
  const savedProject = (saved.body.session?.projects ?? []).find((entry: ForgeProject) => entry.id === projectId);
  assert.ok(savedProject, "the separate real-template project must survive save/reopen");
  const savedCodeFiles = savedProject!.codeFiles ?? {};
  assert.ok(savedCodeFiles["app/page.tsx"]?.includes("SERVER_PERSISTED_EXISTING_FILE"), "an edited generated file must be saved on the server");
  assert.equal(savedCodeFiles["components/ServerOnly.tsx"], newFileSource, "a new Code file must be saved on the server");
  const savedBody = savedProject!.ast.children.find((node: ForgeNode) => node.id === "box_t112");
  const savedKpis = savedBody?.children.find((node: ForgeNode) => node.id === "row_t038");
  assert.deepEqual(savedKpis?.children.map((node: ForgeNode) => node.id), ["card_t029", "card_t025", "card_t033"]);
  assert.equal(savedBody?.children[0]?.children[0]?.children[0]?.props.text, newHeading);

  freshContext = await browser.createBrowserContext();
  freshPage = await freshContext.newPage();
  await freshPage.setViewport({ width: 1600, height: 1000 });
  freshPage.on("pageerror", (error) => errors.push(String(error)));
  freshPage.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  freshPage.on("response", (response) => { if (response.status() >= 400) httpErrors.push(`${response.status()} ${response.url()}`); });
  await freshPage.goto(`${base}/api/v1/health?token=1`, { waitUntil: "networkidle2", timeout: 30_000 });
  await freshPage.evaluate(({ browserSession: browserId, serverSession: serverId }) => {
    localStorage.setItem("forge.session", browserId);
    localStorage.setItem(`forge.${browserId}.projects.v1.session`, serverId);
    localStorage.setItem(`forge.${browserId}.notice.v2`, "e2e");
  }, { browserSession, serverSession });
  assert.equal(await freshPage.evaluate(() => localStorage.getItem("sdex-studio.code-overrides.v1")), null, "the new browser context must not contain local Code overrides");
  await freshPage.goto(`${base}/`, { waitUntil: "networkidle2", timeout: 60_000 });
  if (await freshPage.$('[data-testid="entry-name"]')) {
    await freshPage.type('[data-testid="entry-name"]', "E2E");
    await freshPage.click('[data-testid="entry-start"]');
    await freshPage.waitForSelector('[data-testid="entry"]', { hidden: true, timeout: 10_000 });
  }
  await freshPage.evaluate(() => {
    const dialog = [...document.querySelectorAll('[role="dialog"]')].find((node) =>
      [...node.querySelectorAll("button")].some((button) => (button.textContent ?? "").trim() === "Start building"),
    );
    [...(dialog?.querySelectorAll("button") ?? [])].find((button) => (button.textContent ?? "").trim() === "Start building")?.click();
  });
  await freshPage.waitForSelector(".forge-canvas-root", { timeout: 30_000 });
  await freshPage.waitForFunction((text) => [...document.querySelectorAll(".forge-canvas-root")].some((root) => root.textContent?.includes(text)), { timeout: 20_000 }, newHeading);
  assert.match(await freshPage.$eval('[data-testid="title-project"]', (node) => node.textContent ?? ""), /Northwind Analytics Dashboard/);
  assert.ok(!(await freshPage.$eval(".forge-canvas-root", (root) => root.textContent ?? "")).includes("Avg. order"), "the fresh browser Canvas must restore the saved KPI deletion");
  assert.ok(await freshPage.$eval(".forge-canvas-root", (root, title) => (root.textContent ?? "").includes(title), newHeading), "the fresh browser Canvas must restore the saved title edit");
  if (canvasScreenshotPath) {
    await freshPage.screenshot({ path: canvasScreenshotPath, fullPage: false });
    console.log(`Real Analytics Canvas after server restore saved: ${canvasScreenshotPath}`);
  }

  await freshPage.click('[data-testid="code-btn"]');
  await freshPage.waitForSelector('[data-testid="project-code-panel"]', { timeout: 10_000 });
  await freshPage.click('[data-testid="code-file"][data-file-path="app/page.tsx"]');
  await freshPage.waitForFunction(() => document.querySelector(".cm-content")?.innerText.includes("SERVER_PERSISTED_EXISTING_FILE"), { timeout: 10_000 });
  await freshPage.click('[data-testid="code-file"][data-file-path="components/ServerOnly.tsx"]');
  await freshPage.waitForFunction(() => document.querySelector(".cm-content")?.innerText.includes("RESTORED_FROM_SERVER"), { timeout: 10_000 });
  await openBodyFile(freshPage);
  const reopenedSource = await freshPage.$eval(".cm-content", (node) => node.innerText);
  assert.ok(reopenedSource.includes(newHeading) && !reopenedSource.includes("Avg. order"), "the fresh browser source must reflect the saved Canvas edit");
  assert.ok((await freshPage.$eval('[data-testid="code-file"][data-file-path="components/ServerOnly.tsx"]', (node) => node.textContent ?? "")).includes("ServerOnly.tsx"));
  assert.deepEqual(httpErrors, [], `browser HTTP errors: ${httpErrors.join(" | ")}`);
  assert.deepEqual(errors, [], `browser runtime/console errors: ${errors.join(" | ")}`);
  if (screenshotPath) {
    await freshPage.screenshot({ path: screenshotPath, fullPage: false });
    console.log(`Real Analytics Code tree after server restore saved: ${screenshotPath}`);
  }
  console.log("PASS real SDEX Analytics template: Code→Canvas edits, new and edited project files saved on server, restored in a fresh browser context without local Code overrides");
} finally {
  if (freshPage) await freshPage.close();
  if (freshContext) await freshContext.close();
  await page.close();
  await browser.close();
  await deleteSession(serverSession);
}
