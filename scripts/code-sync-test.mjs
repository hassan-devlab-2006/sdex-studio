import assert from "node:assert/strict";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import puppeteer from "puppeteer-core";
const base = process.env.BASE ?? "http://127.0.0.1:3100";
const executablePath = process.env.CHROME_BIN ?? "/usr/bin/chromium";
const screenshotDir = process.env.SCREENSHOT_DIR?.trim();
if (screenshotDir) await mkdir(screenshotDir, { recursive: true });
const browser = await puppeteer.launch({ executablePath, headless: "new", args: ["--no-sandbox"] });
const errors = [];
const httpErrors = [];
const expectedFontCspBlocks = new Set();

function isExpectedFontCspBlock(text) {
  return text.includes("fonts.googleapis.com/css2?family=Rose+Avenue")
    && text.includes("violates the following Content Security Policy directive");
}

function recordConsoleError(prefix, message) {
  if (message.type() !== "error" || /favicon|Manifest/.test(message.text())) return;
  if (isExpectedFontCspBlock(message.text())) expectedFontCspBlocks.add(message.text());
  else errors.push(`${prefix}: ${message.text()}`);
}

function makeProject(id, name, heading) {
  return {
    id,
    name,
    ast: {
      id: `${id}-page`, type: "Page", name: "Page", props: {},
      style: { width: "100%", minHeight: "100%", display: "flex", flexDirection: "column", background: "#ffffff", color: "#111111" },
      children: [{
        id: `${id}-section`, type: "Section", name: "Sync Hero", props: {},
        style: { display: "flex", flexDirection: "column", gap: "12px", padding: "24px" },
        children: [{
          id: `${id}-heading`, type: "Heading", name: "Title",
          props: { text: heading, level: "h1" }, style: { fontSize: "32px", color: "#111111" }, children: [],
        }],
      }],
    },
  };
}

function fixture(sessionToken) {
  const projectId = `e2e-${sessionToken}`;
  const otherProjectId = `e2e-other-${sessionToken}`;
  return {
    projectId,
    otherProjectId,
    projects: [
      makeProject(projectId, `Code sync ${sessionToken}`, "E2E Start"),
      makeProject(otherProjectId, `Unrelated ${sessionToken}`, "B original"),
    ],
  };
}

async function apiRequest(page, path, options = {}) {
  return page.evaluate(async ({ requestPath, requestOptions }) => {
    const token = document.cookie.match(/(?:^|;\s*)forge_token=([^;]+)/)?.[1] ?? "";
    const response = await fetch(requestPath, {
      ...requestOptions,
      cache: "no-store",
      headers: { ...(requestOptions.headers ?? {}), "x-forge-token": token },
    });
    return { ok: response.ok, status: response.status, body: await response.json() };
  }, { requestPath: path, requestOptions: options });
}

function headingText(project) {
  return project?.ast?.children?.[0]?.children?.[0]?.props?.text;
}

async function assertSavedSession(page, serverSession, projectId, otherProjectId) {
  const response = await apiRequest(page, `/api/v1/sync?session=${encodeURIComponent(serverSession)}`);
  assert.equal(response.ok, true, `saved session GET returned ${response.status}`);
  const projects = response.body.session?.projects ?? [];
  const primary = projects.find((entry) => entry.id === projectId);
  const other = projects.find((entry) => entry.id === otherProjectId);
  assert.equal(headingText(primary), "A from Code", "the first project must retain its edit");
  assert.equal(headingText(other), "B from Code", "the separately edited project must retain its own edit");
  assert.ok(primary?.codeFiles?.["components/CustomFeature.tsx"]?.includes("custom code"), "the first project's custom file must be saved with the server project");
}

async function replaceLiteral(page, before, after) {
  const original = await page.$eval(".cm-content", (node) => node.innerText);
  assert.equal((original.split(before).length - 1), 1, `expected one ${before} literal in the active source file`);
  const expected = original.replace(before, after);
  const selected = await page.evaluate((literal) => {
    const root = document.querySelector(".cm-content");
    if (!root) return false;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const index = node.textContent?.indexOf(literal) ?? -1;
      if (index < 0) continue;
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + literal.length);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      root.focus();
      return true;
    }
    return false;
  }, before);
  assert.equal(selected, true, `the ${before} literal should be selectable in CodeMirror`);
  await page.keyboard.type(after);
  await page.waitForFunction((expectedText) => document.querySelector(".cm-content")?.innerText.trim() === expectedText.trim(), { timeout: 10_000 }, expected);
  assert.equal((await page.$eval(".cm-content", (node) => node.innerText)).trim(), expected.trim(), "only the intended source literal should change");
}

async function selectSectionSource(page, selector) {
  return page.evaluate((panelSelector) => {
    const root = document.querySelector(panelSelector);
    const button = [...(root?.querySelectorAll('[data-testid="code-file"]') ?? [])].find((node) => /^components\/.*\.tsx$/.test(node.getAttribute("data-file-path") ?? ""));
    if (!button) return null;
    button.click();
    return button.textContent?.trim() ?? null;
  }, selector);
}

async function canvasText(page) {
  return page.evaluate(() => [...document.querySelectorAll(".forge-canvas-root")].map((root) => root.innerText).join("\n"));
}

async function waitForAutoSync(page, expectedText) {
  await page.waitForFunction((expected) => {
    const status = document.querySelector('[data-testid="code-sync-status"]')?.textContent ?? "";
    const canvas = [...document.querySelectorAll(".forge-canvas-root")].map((root) => root.innerText).join("\n");
    return /updated in Design/.test(status)
      && canvas.includes(expected)
      && !document.querySelector('[data-testid="code-sync-to-canvas"]');
  }, { timeout: 15_000 }, expectedText);
}

async function runFirstRun() {
  const token = `first_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const sessionKey = `e2e_${token}`;
  const storedSession = `c_${sessionKey}`;
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  page.on("response", (response) => {
    if (response.status() >= 400 && !/favicon|manifest\.webmanifest/i.test(response.url())) httpErrors.push(`${response.status()} ${response.url()}`);
  });
  page.on("pageerror", (error) => errors.push(`first-run: ${String(error)}`));
  page.on("console", (message) => recordConsoleError("first-run", message));
  try {
    await page.goto(`${base}/api/v1/health?token=1`, { waitUntil: "networkidle2", timeout: 30_000 });
    await page.evaluate(({ sessionKey: key, storedSession: stored }) => {
      localStorage.setItem("forge.session", key);
      localStorage.setItem(`forge.${key}.projects.v1.session`, stored);
      localStorage.setItem(`forge.${key}.notice.v2`, "e2e");
    }, { sessionKey, storedSession });
    await page.goto(`${base}/`, { waitUntil: "networkidle2", timeout: 60_000 });
    if (await page.$('[data-testid="entry-name"]')) {
      await page.type('[data-testid="entry-name"]', "E2E");
      await page.click('[data-testid="entry-start"]');
      await page.waitForSelector('[data-testid="entry"]', { hidden: true, timeout: 10_000 });
    }
    await page.evaluate(() => {
      const dialog = [...document.querySelectorAll('[role="dialog"]')].find((node) => [...node.querySelectorAll("button")].some((button) => (button.textContent ?? "").trim() === "Start building"));
      const accept = dialog && [...dialog.querySelectorAll("button")].find((button) => (button.textContent ?? "").trim() === "Start building");
      accept?.click();
    });
    await page.waitForSelector('[data-testid="home"]', { timeout: 30_000 });
    assert.ok(await page.$('[data-testid="home-tab-project"][aria-current="page"]'), "a fresh install should open the Projects section, not the parts catalog");
    assert.ok(await page.$('[data-testid="empty-projects"]'), "first run should show the project launch hero");
    assert.ok(await page.$('[data-testid="home-start-template"]'), "first run should offer a clear template start path");
    assert.ok(await page.$('[data-testid="empty-blank"]'), "first run should offer a clear blank-project path");
    if (screenshotDir) await page.screenshot({ path: path.join(screenshotDir, "00-first-run-1280x800.png") });
    console.log("PASS first-run opens the project launch screen with template and blank-project actions");
  } finally {
    await page.close();
  }
}

async function runViewport(width, height, index) {
  const token = `v${index}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const browserSession = `e2e_${token}`;
  const serverSession = `c_e2e_${token}`;
  const { projectId, otherProjectId, projects } = fixture(token);
  const page = await browser.newPage();
  await page.setViewport({ width, height });
  page.on("response", (response) => {
    if (response.status() >= 400 && !/favicon|manifest\.webmanifest/i.test(response.url())) httpErrors.push(`${response.status()} ${response.url()}`);
  });
  page.on("pageerror", (error) => errors.push(`${width}x${height}: ${String(error)}`));
  page.on("console", (message) => recordConsoleError(`${width}x${height}`, message));

  try {
    // This same-origin health call establishes the install cookie used by the real browser API client.
    await page.goto(`${base}/api/v1/health?token=1`, { waitUntil: "networkidle2", timeout: 30_000 });
    await page.evaluate(({ sessionKey, storedSession }) => {
      localStorage.setItem("forge.session", sessionKey);
      localStorage.setItem(`forge.${sessionKey}.projects.v1.session`, storedSession);
      localStorage.setItem(`forge.${sessionKey}.notice.v2`, "e2e");
    }, { sessionKey: browserSession, storedSession: serverSession });

    const before = await apiRequest(page, `/api/v1/sync?session=${encodeURIComponent(serverSession)}`);
    assert.equal(before.ok, true, `could not check isolated browser fixture: ${before.status}`);
    assert.equal(before.body.none, true, `test session ${serverSession} must not exist before the run`);
    const seed = await apiRequest(page, "/api/v1/sync", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        session: serverSession,
        projects,
        ui: { activeProjectId: projectId, openIds: [projectId, otherProjectId], home: false },
        rev: null,
      }),
    });
    assert.equal(seed.ok, true, `could not seed isolated browser fixture: ${seed.status} ${JSON.stringify(seed.body)}`);
    console.log(`E2E TEST RECORD ${serverSession} ${projectId} ${otherProjectId}`);

    await page.goto(`${base}/`, { waitUntil: "networkidle2", timeout: 60_000 });
    if (await page.$('[data-testid="entry-name"]')) {
      await page.type('[data-testid="entry-name"]', "E2E");
      await page.click('[data-testid="entry-start"]');
      await page.waitForSelector('[data-testid="entry"]', { hidden: true, timeout: 10_000 });
    }
    await page.evaluate(() => {
      const dialog = [...document.querySelectorAll('[role="dialog"]')].find((node) => [...node.querySelectorAll("button")].some((button) => (button.textContent ?? "").trim() === "Start building"));
      const accept = dialog && [...dialog.querySelectorAll("button")].find((button) => (button.textContent ?? "").trim() === "Start building");
      accept?.click();
    });
    await page.waitForSelector('[data-testid="code-btn"]', { timeout: 30_000 });
    await page.waitForSelector(".forge-canvas-root", { timeout: 20_000 });
    const canvasLayout = await page.$$eval('[data-testid="canvas-project"]', (nodes) => nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    }));
    assert.equal(canvasLayout.length, 2, `${width}x${height}: both open projects should have a canvas preview`);
    if (width < 1500) {
      assert.ok(Math.abs(canvasLayout[0].left - canvasLayout[1].left) <= 1, `${width}x${height}: two project previews should stack when the work area is narrow: ${JSON.stringify(canvasLayout)}`);
      assert.ok(Math.abs(canvasLayout[0].top - canvasLayout[1].top) > 200, `${width}x${height}: stacked previews should use separate rows: ${JSON.stringify(canvasLayout)}`);
    } else {
      assert.ok(Math.abs(canvasLayout[0].left - canvasLayout[1].left) > 350, `${width}x${height}: two project previews should sit side by side when the work area is wide: ${JSON.stringify(canvasLayout)}`);
      assert.ok(Math.abs(canvasLayout[0].top - canvasLayout[1].top) <= 1, `${width}x${height}: side-by-side previews should share one row: ${JSON.stringify(canvasLayout)}`);
    }
    const previewButtons = await page.$$('[data-testid="preview-btn"]');
    assert.equal(previewButtons.length, 1, `${width}x${height}: Preview should be available exactly once in the desktop chrome`);
    if (screenshotDir) await page.screenshot({ path: path.join(screenshotDir, `01-workbench-${width}x${height}.png`) });
    assert.match(await page.$eval('[data-testid="title-project"]', (node) => node.textContent ?? ""), /Code sync/, "saved project should open in its own desktop editor");
    const projectCodeButton = `[data-testid="project-code-${projectId}"]`;
    await page.waitForSelector(projectCodeButton, { timeout: 10_000 });
    if (screenshotDir && index === 1) await page.screenshot({ path: path.join(screenshotDir, "01-project-code-button.png") });
    await page.click(projectCodeButton);
    const panel = '[data-testid="project-code-panel"]';
    await page.waitForSelector(panel, { timeout: 10_000 });
    await page.waitForSelector('[data-testid="code-mode-active"]', { timeout: 10_000 });
    assert.equal(await page.$eval('[data-testid="code-mode-active"]', (node) => node.textContent?.trim()), "Code", "the source workspace should clearly identify Code mode");
    assert.ok(await page.$('[data-testid="code-switch-design"]'), "Code mode should expose a clear Design switch");
    const projectPicker = await page.$eval('[data-testid="code-project-select"]', (node) => ({ width: node.getBoundingClientRect().width, title: node.title }));
    assert.ok(projectPicker.width > 260, `${width}x${height}: the project picker should be wider than its previous 260px cap: ${projectPicker.width}px`);
    assert.equal(projectPicker.title, projects[0].name, "the project picker should expose the full current project name on hover");
    if (screenshotDir) await page.screenshot({ path: path.join(screenshotDir, `02-full-project-code-mode-${width}x${height}.png`) });
    const explorerState = await page.evaluate(() => ({
      folders: [...document.querySelectorAll('[data-testid="code-folder"]')].map((node) => node.getAttribute("data-folder-path")),
      files: [...document.querySelectorAll('[data-testid="code-file"]')].map((node) => node.getAttribute("data-file-path")),
    }));
    assert.ok(["app", "components", "lib"].every((folder) => explorerState.folders.includes(folder)), `project folders should be visible in the Code explorer: ${JSON.stringify(explorerState.folders)}`);
    assert.ok(["app/page.tsx", "app/layout.tsx", "app/globals.css", "components/SyncHero.tsx", "lib/tokens.ts", "package.json", "README.md", "tsconfig.json"].every((file) => explorerState.files.includes(file)), `complete generated project files should be browsable: ${JSON.stringify(explorerState.files)}`);
    await page.click('[data-testid="code-folder"][data-folder-path="app"]');
    await page.waitForFunction(() => !document.querySelector('[data-testid="code-file"][data-file-path="app/page.tsx"]'), { timeout: 5_000 });
    await page.click('[data-testid="code-folder"][data-folder-path="app"]');
    await page.waitForSelector('[data-testid="code-file"][data-file-path="app/page.tsx"]', { timeout: 5_000 });
    const bounds = await page.$eval(panel, (node) => {
      const r = node.getBoundingClientRect();
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
    });
    // Keep the global app chrome visible; Code must fill the complete project work area beneath it.
    assert.ok(Math.abs(bounds.left) <= 1 && Math.abs(bounds.right - width) <= 1, `${width}x${height}: Code mode must span the full project work-area width: ${JSON.stringify(bounds)}`);
    assert.ok(bounds.top >= 40 && bounds.top <= 56 && bounds.bottom >= height - 32 && bounds.bottom <= height, `${width}x${height}: Code mode must fill the project work area between the persistent app bars: ${JSON.stringify(bounds)}`);
    assert.ok(bounds.height >= height - 80, `${width}x${height}: Code mode must replace the entire project workspace: ${JSON.stringify(bounds)}`);

    const componentA = await selectSectionSource(page, panel);
    assert.ok(componentA, "the first generated section component should be available in the file list");
    await page.waitForFunction(() => document.querySelector(".cm-content")?.innerText.includes("E2E Start"), { timeout: 10_000 });
    await replaceLiteral(page, "E2E Start", "A from Code");
    await waitForAutoSync(page, "A from Code");

    // The first project's visual edit should already be in Design before switching projects.
    await page.select('[data-testid="code-project-select"]', otherProjectId);
    await page.waitForFunction((id) => document.querySelector('[data-testid="code-project-select"]')?.value === id, { timeout: 10_000 }, otherProjectId);
    const componentB = await selectSectionSource(page, panel);
    assert.ok(componentB, "the second project's generated section component should be available");
    await page.waitForFunction(() => document.querySelector(".cm-content")?.innerText.includes("B original"), { timeout: 10_000 });
    assert.ok(!(await page.$('[data-testid="code-sync-to-canvas"]')), "Project A's override must not leak into Project B");

    await replaceLiteral(page, "B original", "B from Code");
    await waitForAutoSync(page, "B from Code");
    assert.ok(!(await page.$('[data-testid="code-sync-to-canvas"]')), "an automatically synced visual edit should no longer need the manual sync control");
    if (screenshotDir && index === 1) await page.screenshot({ path: path.join(screenshotDir, "03-code-edits-synced.png") });

    await page.select('[data-testid="code-project-select"]', projectId);
    await page.waitForFunction((id) => document.querySelector('[data-testid="code-project-select"]')?.value === id, { timeout: 10_000 }, projectId);
    await selectSectionSource(page, panel);
    await page.waitForFunction(() => document.querySelector(".cm-content")?.innerText.includes("A from Code"), { timeout: 10_000 });
    assert.ok(!(await page.$('[data-testid="code-sync-to-canvas"]')), "Project B's override must not leak back into Project A");

    await page.evaluate(() => { window.prompt = () => "components/CustomFeature.tsx"; });
    await page.click('[data-testid="code-add-file"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="project-code-panel"]')?.innerText.includes("components/CustomFeature.tsx"), { timeout: 10_000 });
    await page.click(".cm-content");
    await page.keyboard.type("export default function CustomFeature() { return <div>custom code</div>; }");
    await page.waitForFunction(() => document.querySelector(".cm-content")?.innerText.includes("custom code"), { timeout: 10_000 });
    await page.click('[data-testid="code-switch-design"]');
    await page.waitForSelector(panel, { hidden: true, timeout: 10_000 });
    await page.click('[data-testid="code-btn"]');
    await page.waitForSelector(panel, { timeout: 10_000 });
    const customFileOpened = await page.evaluate((panelSelector) => {
      const root = document.querySelector(panelSelector);
      const button = root?.querySelector('[data-testid="code-file"][data-file-path="components/CustomFeature.tsx"]');
      button?.click();
      return Boolean(button);
    }, panel);
    assert.equal(customFileOpened, true, "a custom project file should remain available after closing and reopening Code");
    await page.waitForFunction(() => document.querySelector(".cm-content")?.innerText.includes("custom code"), { timeout: 10_000 });
    await page.click('[aria-label="Close code"]');

    await page.waitForFunction(async () => {
      const text = [...document.querySelectorAll(".forge-canvas-root")].map((root) => root.innerText).join("\n");
      return text.includes("A from Code") && text.includes("B from Code");
    }, { timeout: 10_000 });

    const undoState = await page.$eval('[data-testid="tb-undo"]', (button) => ({ disabled: button.disabled, rect: button.getBoundingClientRect().toJSON() }));
    assert.equal(undoState.disabled, false, `Sync should create an Undo step: ${JSON.stringify(undoState)}`);
    await page.click('[data-testid="tb-undo"]');
    await page.waitForFunction(() => {
      const text = [...document.querySelectorAll(".forge-canvas-root")].map((root) => root.innerText).join("\n");
      return text.includes("A from Code") && text.includes("B original") && !text.includes("B from Code");
    }, { timeout: 10_000 });
    await page.click('[data-testid="tb-redo"]');
    await page.waitForFunction(() => {
      const text = [...document.querySelectorAll(".forge-canvas-root")].map((root) => root.innerText).join("\n");
      return text.includes("A from Code") && text.includes("B from Code");
    }, { timeout: 10_000 });

    await page.click('[data-testid="save-btn"]');
    await page.waitForFunction(() => {
      const state = document.querySelector('[data-testid="save-state"]');
      return state?.getAttribute("data-state") === "saved" && state.getAttribute("data-where") === "server";
    }, { timeout: 20_000 });
    await assertSavedSession(page, serverSession, projectId, otherProjectId);

    await page.reload({ waitUntil: "networkidle2", timeout: 60_000 });
    await page.waitForSelector('[data-testid="code-btn"]', { timeout: 30_000 });
    await page.waitForFunction(() => {
      const text = [...document.querySelectorAll(".forge-canvas-root")].map((root) => root.innerText).join("\n");
      return text.includes("A from Code") && text.includes("B from Code");
    }, { timeout: 20_000 });
    await assertSavedSession(page, serverSession, projectId, otherProjectId);
    if (screenshotDir) await page.screenshot({ path: path.join(screenshotDir, `04-design-after-code-edit-${width}x${height}.png`) });
    console.log(`PASS project isolation/switching, Code→Design, Undo/Redo, server save and reopen at ${width}×${height} (${componentA} ↔ ${componentB})`);
  } catch (error) {
    const diagnostics = await page.evaluate(() => ({
      url: location.href,
      title: document.title,
      text: (document.body?.innerText ?? "").slice(0, 1800),
      buttons: [...document.querySelectorAll("button")].map((button) => (button.innerText ?? "").trim()).filter(Boolean).slice(0, 40),
      testIds: [...document.querySelectorAll("[data-testid]")].map((node) => node.getAttribute("data-testid")).slice(0, 80),
      sessionId: localStorage.getItem("forge." + localStorage.getItem("forge.session") + ".projects.v1.session"),
    })).catch((diagnosticError) => ({ diagnosticError: String(diagnosticError) }));
    console.error(`E2E page diagnostics at ${width}×${height}: ${JSON.stringify(diagnostics)}`);
    throw error;
  } finally {
    await page.close();
    const dataRoot = process.env.FORGE_DATA_DIR?.trim() || path.join(process.cwd(), ".forge-data");
    await rm(path.join(dataRoot, "sessions", `${serverSession}.json`), { force: true });
  }
}

try {
  await runFirstRun();
  await runViewport(1280, 800, 1);
  await runViewport(1920, 1080, 2);
  assert.deepEqual(httpErrors, [], `browser HTTP errors: ${httpErrors.join(" | ")}`);
  assert.deepEqual(errors, [], `browser runtime/console errors: ${errors.join(" | ")}`);
  console.log("PASS no browser HTTP, runtime, or console errors");
  if (expectedFontCspBlocks.size) console.log(`INFO ${expectedFontCspBlocks.size} external Rose Avenue stylesheet warning(s) were blocked by the app's current CSP`);
} finally {
  await browser.close();
}
