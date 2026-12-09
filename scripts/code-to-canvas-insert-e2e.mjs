import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base = process.env.BASE ?? "http://127.0.0.1:3100";
const executablePath = process.env.CHROME_BIN ?? "/usr/bin/chromium";
const token = `insert-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const browserSession = `e2e_${token}`;
const serverSession = `c_e2e_${token}`;
const projectId = `project-${token}`;
const projectName = `Code Insert Nested JSX ${token}`;
const marker = "Made in Code";
const nestedCopy = "Select and drag each element";
const pixelData = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/zJwAAAAASUVORK5CYII=";
const unsupportedMarker = `UnsupportedKeep-${token}`;
const browser = await puppeteer.launch({ executablePath, headless: "new", args: ["--no-sandbox"] });
const errors = [];
const httpErrors = [];

function fixture() {
  return {
    id: projectId,
    name: projectName,
    ast: {
      id: `${projectId}-page`, type: "Page", name: "Page", props: {},
      style: { width: "100%", minHeight: "100%", display: "flex", flexDirection: "column", background: "#ffffff", color: "#111111" },
      children: [{
        id: `${projectId}-section`, type: "Section", name: "CodeE2E", props: {},
        style: { display: "flex", flexDirection: "column", gap: "12px", padding: "24px" },
        children: [
          { id: `${projectId}-heading`, type: "Heading", name: "Title", props: { text: "Initial Canvas", level: "h1" }, style: { fontSize: "32px", color: "#111111" }, children: [] },
          { id: `${projectId}-delete`, type: "Text", name: "Delete from Code", props: { text: "Delete this block from Code" }, style: {}, children: [] },
          { id: `${projectId}-reorder`, type: "Button", name: "Reorder from Code", props: { text: "Reordered from Code" }, style: {}, children: [] },
        ],
      }],
    },
  };
}
async function apiRequest(page, path, options = {}) {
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
async function replaceEditor(page, content) {
  const editor = await page.waitForSelector(".cm-content", { timeout: 10_000 });
  await editor.click();
  await page.keyboard.down("Control");
  await page.keyboard.press("A");
  await page.keyboard.up("Control");
  const cdp = await page.createCDPSession();
  await cdp.send("Input.insertText", { text: content });
  await cdp.detach();
  const contentMarker = content.includes(marker) ? marker : content.match(/UnsupportedKeep-[\w-]+/)?.[0];
  assert.ok(contentMarker, "replacement text must contain a fixture marker");
  await page.waitForFunction((expectedMarker) => document.querySelector(".cm-content")?.innerText.includes(expectedMarker), { timeout: 10_000 }, contentMarker);
}
async function clickSourceFile(page, pathEnding) {
  const didClick = await page.evaluate((ending) => {
    const panel = document.querySelector('[data-testid="project-code-panel"]');
    const buttons = [...(panel?.querySelectorAll("aside button") ?? [])];
    const button = buttons.find((entry) => (entry.textContent ?? "").trim().endsWith(ending));
    button?.click();
    return Boolean(button);
  }, pathEnding);
  assert.equal(didClick, true, `could not find source file ending with ${pathEnding}`);
  await page.waitForFunction((ending) => {
    const text = document.querySelector('[data-testid="project-code-panel"] aside')?.innerText ?? "";
    return text.includes(ending);
  }, { timeout: 10_000 }, pathEnding);
}
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("response", (response) => { if (response.status() >= 400) httpErrors.push(`${response.status()} ${response.url()}`); });
  // The health endpoint establishes the same-origin install cookie used by the app's API client.
  await page.goto(`${base}/api/v1/health?token=1`, { waitUntil: "networkidle2", timeout: 30_000 });
  await page.evaluate(({ session, stored }) => {
    localStorage.setItem("forge.session", session);
    localStorage.setItem(`forge.${session}.projects.v1.session`, stored);
    localStorage.setItem(`forge.${session}.notice.v2`, "e2e");
  }, { session: browserSession, stored: serverSession });
  const before = await apiRequest(page, `/api/v1/sync?session=${encodeURIComponent(serverSession)}`);
  assert.equal(before.ok, true, `sync API health failed: ${before.status}`);
  assert.equal(before.body.none, true, "isolated test session unexpectedly exists already");
  const seed = await apiRequest(page, "/api/v1/sync", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ session: serverSession, projects: [fixture()], ui: { activeProjectId: projectId, openIds: [projectId], home: false }, rev: null }),
  });
  assert.equal(seed.ok, true, `could not seed E2E project: ${seed.status} ${JSON.stringify(seed.body)}`);
  console.log(`E2E TEST RECORD ${serverSession} ${projectId}`);

  await page.goto(`${base}/`, { waitUntil: "networkidle2", timeout: 60_000 });
  if (await page.$('[data-testid="entry-name"]')) {
    await page.type('[data-testid="entry-name"]', "E2E");
    await page.click('[data-testid="entry-start"]');
    await page.waitForSelector('[data-testid="entry"]', { hidden: true, timeout: 10_000 });
  }
  await page.evaluate(() => {
    const dialog = [...document.querySelectorAll('[role="dialog"]')].find((node) => [...node.querySelectorAll("button")].some((button) => (button.textContent ?? "").trim() === "Start building"));
    [...(dialog?.querySelectorAll("button") ?? [])].find((button) => (button.textContent ?? "").trim() === "Start building")?.click();
  });
  await page.waitForSelector('[data-testid="code-btn"]', { timeout: 30_000 });
  await page.waitForSelector(".forge-canvas-root", { timeout: 20_000 });
  assert.match(await page.$eval('[data-testid="title-project"]', (node) => node.textContent ?? ""), /Code Insert/);
  await page.click('[data-testid="code-btn"]');
  const panel = '[data-testid="project-code-panel"]';
  await page.waitForSelector(panel, { timeout: 10_000 });
  await clickSourceFile(page, "components/CodeE2E.tsx");
  const initial = await page.$eval(".cm-content", (node) => node.innerText);
  const initialLines = initial.split("\n");
  const lineForId = (id) => initialLines.find((line) => line.includes(`data-forge-id="${id}"`));
  const headingLine = lineForId(`${projectId}-heading`);
  const deleteLine = lineForId(`${projectId}-delete`);
  const reorderLine = lineForId(`${projectId}-reorder`);
  assert.ok(headingLine && deleteLine && reorderLine, "fixture must have stable IDs for all original elements");
  const codeLines = initialLines.filter((line) => !line.includes(`data-forge-id="${projectId}-heading"`)
    && !line.includes(`data-forge-id="${projectId}-delete"`) && !line.includes(`data-forge-id="${projectId}-reorder"`));
  const sectionLine = codeLines.findIndex((line) => line.includes(`data-forge-id="${projectId}-section"`));
  assert.ok(sectionLine >= 0, "generated section root must have a stable ID");
  // Delete one existing text node and reorder two retained IDs before adding a nested static subtree.
  codeLines.splice(sectionLine + 1, 0, reorderLine, headingLine);
  const reorderedWithoutDelete = codeLines.join("\n");
  const insertionPoint = reorderedWithoutDelete.lastIndexOf("</section>");
  assert.ok(insertionPoint >= 0, "generated section component must have a closing JSX tag");
  const withStatic = `${reorderedWithoutDelete.slice(0, insertionPoint)}<div className="flex flex-col gap-[12px] p-[48px] bg-[#e8f0ff]">\n  <h3 className="text-[20px] text-[#202b50]">${marker}</h3>\n  <p>${nestedCopy}</p>\n  <button className="p-[8px] bg-[#304fa0] text-[#ffffff]">Nested action</button>\n  <img src="${pixelData}" alt="Pixel test" className="w-[48px] h-[48px]" />\n</div>\n${reorderedWithoutDelete.slice(insertionPoint)}`;
  await replaceEditor(page, withStatic);

  // Add intentionally unsupported dynamic/custom source in its own file. It must remain as code,
  // while the supported static JSX in the visual component is synced to the Canvas.
  page.once("dialog", async (dialog) => dialog.accept("components/UnsupportedCode.tsx"));
  await page.click('[data-testid="code-add-file"]');
  await page.waitForFunction(() => {
    const active = [...(document.querySelector('[data-testid="project-code-panel"] aside')?.querySelectorAll("button") ?? [])].find((button) => button.className.includes("bg-[#292435]"));
    return (active?.innerText ?? "").includes("UnsupportedCode.tsx") && !document.querySelector(".cm-content")?.innerText.includes("Initial Canvas");
  }, { timeout: 10_000 });
  const unsupportedSource = `// ${unsupportedMarker}\nexport const dynamicNodes = items.map((item) => <UnregisteredWidget key={item.id} item={item} />);\n`;
  await replaceEditor(page, unsupportedSource);
  await clickSourceFile(page, "components/CodeE2E.tsx");
  await page.waitForFunction((text) => document.querySelector(".cm-content")?.innerText.includes(text) && document.querySelector(".cm-content")?.innerText.includes("Initial Canvas"), { timeout: 10_000 }, marker);
  await page.click('[data-testid="code-sync-to-canvas"]');
  await page.waitForSelector('[data-testid="code-sync-status"]', { timeout: 10_000 });
  const syncStatus = await page.$eval('[data-testid="code-sync-status"]', (node) => node.innerText);
  const editedSource = await page.$eval(".cm-content", (node) => node.innerText);
  assert.match(syncStatus, /updated in Design/, `supported JSX should sync; status: ${syncStatus}; source: ${editedSource}`);
  assert.match(syncStatus, /remains saved as code/);
  assert.ok(editedSource.includes(`data-forge-id="${projectId}-reorder"`), "the reordered block's stable ID must remain in Code");
  assert.ok(!editedSource.includes(`data-forge-id="${projectId}-delete"`), "the deleted block must be absent from Code");
  await page.click('button[aria-label="Close code"]');

  await page.waitForFunction((text) => [...document.querySelectorAll(".forge-canvas-root")].some((root) => root.innerText.includes(text)), { timeout: 15_000 }, marker);
  await page.waitForFunction((ids) => {
    const children = [...(document.querySelector('.forge-canvas-root [data-forge-type="Section"]')?.querySelectorAll(":scope > [data-forge-id]") ?? [])];
    return children[0]?.getAttribute("data-forge-id") === ids[0]
      && children[1]?.getAttribute("data-forge-id") === ids[1]
      && children[2]?.getAttribute("data-forge-type") === "Box"
      && !children.some((entry) => entry.getAttribute("data-forge-id") === ids[2]);
  }, { timeout: 10_000 }, [`${projectId}-reorder`, `${projectId}-heading`, `${projectId}-delete`]);
  const node = await page.waitForFunction((text) => [...document.querySelectorAll(".forge-canvas-root [data-forge-id]")].find((entry) => entry.textContent?.trim() === text) ?? null, { timeout: 10_000 }, marker);
  const nodeHandle = await node.asElement();
  assert.ok(nodeHandle, "nested static heading should render as a selectable Forge Canvas node");
  await nodeHandle.click();
  await page.waitForFunction((text) => [...document.querySelectorAll(".forge-canvas-root [data-forge-id][data-selected='true']")].some((entry) => entry.textContent?.trim() === text), { timeout: 10_000 }, marker);
  const nestedBoxHandle = await page.waitForFunction((text) => [...document.querySelectorAll('.forge-canvas-root [data-forge-type="Box"]')].find((entry) => entry.textContent?.includes(text)) ?? null, { timeout: 10_000 }, marker);
  const nestedBox = await nestedBoxHandle.asElement();
  assert.ok(nestedBox, "new div should become a selectable Box container");
  const nestedTypes = await nestedBox.evaluate((box) => [...box.children].map((entry) => entry.getAttribute("data-forge-type")).filter(Boolean));
  assert.deepEqual(nestedTypes, ["Heading", "Text", "Button", "Image"], "nested JSX descendants should become the expected Canvas node types");
  assert.ok((await page.$eval(".forge-canvas-root", (root) => root.textContent ?? "")).includes(nestedCopy), "nested paragraph should render in Canvas");
  for (const type of nestedTypes) {
    const child = await nestedBox.$(`[data-forge-type="${type}"]`);
    assert.ok(child, `${type} must exist inside the converted Box`);
    await child.click();
    try { await page.waitForFunction((node) => node.getAttribute("data-selected") === "true", { timeout: 3_000 }, child); }
    catch (error) {
      const details = await child.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        return { rect: rect.toJSON(), selected: element.getAttribute("data-selected"), hit: hit?.outerHTML.slice(0, 300), active: document.querySelector('.forge-canvas-root [data-selected="true"]')?.outerHTML.slice(0, 300) };
      });
      console.error(`Failed selecting nested ${type}: ${JSON.stringify(details)}`);
      throw error;
    }
  }
  const boxRect = await nestedBox.boundingBox();
  assert.ok(boxRect && boxRect.width > 0 && boxRect.height > 0, "nested Box should have a visible Canvas hit area");
  await page.mouse.click(boxRect.x + 4, boxRect.y + 4);
  await page.waitForFunction((text) => [...document.querySelectorAll('.forge-canvas-root [data-forge-type="Box"][data-selected="true"]')].some((entry) => entry.textContent?.includes(text)), { timeout: 10_000 }, marker);
  const dragPoints = await page.evaluate((text) => {
    const nodes = [...document.querySelectorAll(".forge-canvas-root [data-forge-id]")];
    const source = nodes.find((entry) => entry.getAttribute("data-forge-type") === "Box" && entry.textContent?.includes(text));
    const target = nodes.find((entry) => entry.getAttribute("data-forge-type") === "Heading" && entry.textContent?.trim() === "Initial Canvas");
    if (!source || !target || !source.draggable) return null;
    const sourceRect = source.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    return {
      sourceId: source.getAttribute("data-forge-id"), targetId: target.getAttribute("data-forge-id"),
      start: { x: sourceRect.left + 4, y: sourceRect.top + 4 },
      // The upper edge of the heading is its valid "before" drop position.
      end: { x: targetRect.left + targetRect.width / 2, y: targetRect.top + Math.min(2, targetRect.height / 4) },
    };
  }, marker);
  assert.ok(dragPoints, "selected inserted Canvas node must be draggable and have a distinct sibling drop target");
  assert.notEqual(dragPoints.sourceId, dragPoints.targetId, "drop target must differ from the inserted node");
  await page.mouse.move(dragPoints.start.x, dragPoints.start.y);
  await page.mouse.down();
  for (let step = 1; step <= 12; step++) {
    await page.mouse.move(dragPoints.start.x + (dragPoints.end.x - dragPoints.start.x) * step / 12,
      dragPoints.start.y + (dragPoints.end.y - dragPoints.start.y) * step / 12);
    await new Promise((resolve) => setTimeout(resolve, 40));
  }
  await page.mouse.up();
  await page.waitForFunction((text) => {
    const root = document.querySelector(".forge-canvas-root");
    const children = [...(root?.querySelectorAll('[data-forge-type="Section"] > [data-forge-id]') ?? [])];
    const markerIndex = children.findIndex((entry) => entry.getAttribute("data-forge-type") === "Box" && entry.textContent?.includes(text));
    const headingIndex = children.findIndex((entry) => entry.getAttribute("data-forge-type") === "Heading" && entry.textContent?.trim() === "Initial Canvas");
    return markerIndex >= 0 && headingIndex >= 0 && markerIndex < headingIndex
      && children[0]?.getAttribute("data-forge-id")?.endsWith("-reorder")
      && !children.some((entry) => entry.textContent?.includes("Delete this block from Code"));
  }, { timeout: 10_000 }, marker);
  console.log("PASS real pointer drag reordered the nested JSX Box before its sibling; all four child types rendered and unsupported dynamic/custom code was retained");

  await page.click('[data-testid="save-btn"]');
  await page.waitForFunction(() => /Saved/.test(document.querySelector('[data-testid="save-btn"]')?.innerText ?? ""), { timeout: 15_000 });
  await page.reload({ waitUntil: "networkidle2", timeout: 60_000 });
  await page.waitForSelector(".forge-canvas-root", { timeout: 20_000 });
  await page.waitForFunction((text) => [...document.querySelectorAll(".forge-canvas-root")].some((root) => root.innerText.includes(text)), { timeout: 15_000 }, marker);
  await page.waitForFunction((text) => {
    const children = [...(document.querySelector(".forge-canvas-root")?.querySelectorAll('[data-forge-type="Section"] > [data-forge-id]') ?? [])];
    const markerIndex = children.findIndex((entry) => entry.getAttribute("data-forge-type") === "Box" && entry.textContent?.includes(text));
    const headingIndex = children.findIndex((entry) => entry.getAttribute("data-forge-type") === "Heading" && entry.textContent?.trim() === "Initial Canvas");
    return markerIndex >= 0 && headingIndex >= 0 && markerIndex < headingIndex
      && children[0]?.getAttribute("data-forge-id")?.endsWith("-reorder")
      && !children.some((entry) => entry.textContent?.includes("Delete this block from Code"));
  }, { timeout: 10_000 }, marker);
  await page.click('[data-testid="code-btn"]');
  await page.waitForSelector(panel, { timeout: 10_000 });
  await clickSourceFile(page, "components/UnsupportedCode.tsx");
  await page.waitForFunction((text) => document.querySelector(".cm-content")?.innerText.includes(text), { timeout: 10_000 }, unsupportedMarker);
  assert.ok((await page.$eval(".cm-content", (editor) => editor.innerText)).includes("UnregisteredWidget"), "unsupported custom JSX must remain available after save/reopen");
  await page.click('button[aria-label="Close code"]');
  const saved = await apiRequest(page, `/api/v1/sync?session=${encodeURIComponent(serverSession)}`);
  assert.equal(saved.ok, true, `reopen session GET failed: ${saved.status}`);
  const savedProject = (saved.body.session?.projects ?? []).find((entry) => entry.id === projectId);
  assert.ok(savedProject, "saved project should remain in the server session");
  assert.ok(JSON.stringify(savedProject.ast).includes(marker), "inserted Canvas node should remain in the saved project AST");
  const section = savedProject.ast.children?.find((entry) => entry.id === `${projectId}-section`);
  assert.ok(section, "saved AST should contain the seeded Section");
  const savedChildren = section.children ?? [];
  assert.deepEqual(savedChildren.map((entry) => entry.type), ["Button", "Box", "Heading"]);
  assert.equal(savedChildren[0]?.id, `${projectId}-reorder`, "the reordered original Button must retain its ID");
  assert.ok(savedChildren[1]?.id.startsWith("code_"), "the inserted JSX Box should receive a stable Canvas ID");
  assert.equal(savedChildren[2]?.id, `${projectId}-heading`, "the original heading must retain its ID");
  assert.ok(!JSON.stringify(savedChildren).includes("Delete this block from Code"), "deleted Canvas text must stay deleted after reopen");
  const savedBox = savedChildren.find((entry) => entry.type === "Box" && JSON.stringify(entry).includes(marker));
  const savedMarkerIndex = savedBox ? savedChildren.indexOf(savedBox) : -1;
  const savedHeadingIndex = savedChildren.findIndex((entry) => JSON.stringify(entry).includes("Initial Canvas"));
  assert.ok(savedMarkerIndex >= 0 && savedHeadingIndex >= 0 && savedMarkerIndex < savedHeadingIndex,
    "saved/reopened AST should preserve the dragged nested Box before its heading sibling");
  assert.deepEqual(savedBox.children?.map((entry) => entry.type), ["Heading", "Text", "Button", "Image"], "saved/reopened AST should preserve nested Canvas children");
  assert.equal(savedBox.children?.[0]?.props.text, marker);
  assert.equal(savedBox.children?.[2]?.props.text, "Nested action");
  assert.equal(savedBox.children?.[3]?.props.alt, "Pixel test");
  assert.deepEqual(httpErrors, [], `browser HTTP errors: ${httpErrors.join(" | ")}`);
  assert.deepEqual(errors, [], `browser runtime/console errors: ${errors.join(" | ")}`);
  if (process.env.E2E_SCREENSHOT) {
    const selectedBox = await page.waitForFunction((text) => [...document.querySelectorAll('.forge-canvas-root [data-forge-type="Box"]')].find((entry) => entry.textContent?.includes(text)) ?? null, { timeout: 10_000 }, marker);
    const selectedRect = await selectedBox.asElement().boundingBox();
    assert.ok(selectedRect);
    await page.mouse.click(selectedRect.x + 4, selectedRect.y + 4);
    await page.waitForFunction((text) => [...document.querySelectorAll('.forge-canvas-root [data-forge-type="Box"][data-selected="true"]')].some((entry) => entry.textContent?.includes(text)), { timeout: 10_000 }, marker);
    await page.screenshot({ path: process.env.E2E_SCREENSHOT });
    console.log(`E2E screenshot saved: ${process.env.E2E_SCREENSHOT}`);
  }
  await page.close();
  console.log("PASS save/reopen preserved the inserted Canvas node and retained code override");
} finally {
  await browser.close();
}
