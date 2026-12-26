import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import { buildProjectZip } from "../src/lib/codegen/download-zip";
import { applyCodeOverrides, getProjectExportFiles, isSafeProjectFilePath } from "../src/lib/codegen/code-overrides";
import { MAX_CODE_FILE_BYTES, MAX_CODE_FILES_PER_PROJECT, sanitizeProjectCodeFiles, sanitizeProjectCodeIssues } from "../src/lib/codegen/code-files";
import { syncCodeEditsToCanvas, syncCodeEditsToCanvasByFile } from "../src/lib/codegen/code-to-canvas";
import { closeOpenProject, MAX_OPEN_PROJECTS, promoteOpenProject, restoreOpenProjects } from "../src/lib/editor/openProjects";
import { importFolder, inspectImportedFile, listFiles, readImportedFile } from "../src/lib/server/importProject";
import { TEMPLATE_CATALOG } from "../src/lib/ast/templates/catalog";
import { MAX_TEMPLATE_FILE_BYTES, parseTemplateFile } from "../src/lib/ast/templates/from-file";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import { deletePart, extractProjectParts, loadSavedParts, savePart, savedPartNode } from "../src/lib/ast/pieces/userParts";
import { PRESETS, buildPreset, pageSurface, reink } from "../src/lib/ast/library";
import { PAGE_SURFACE, contrastRatio, firstColor, surfaceOver } from "../src/lib/ast/contrast";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import { sanitizeNode, sanitizeProject, validateNode, validateProject, safeImageSrc } from "../src/lib/ast/validate";
import { generateProjectFiles } from "../src/lib/codegen/react";
import { countNodes, findNode, moveNode, moveNodes, updateNode } from "../src/lib/ast/ops";
import { groupNodes, ungroupNode } from "../src/lib/ast/group";
import { hashSecret, checkSecret } from "../src/lib/server/store";
import { exportFiles as exportApiProjectFiles } from "../src/lib/server/api";
import { planSwap } from "../src/lib/ast/swap";
import { lookOf, themeFromAst } from "../src/lib/ast/look";
import { retheme } from "../src/lib/ast/theme";
import { normalizeLength } from "../src/lib/editor/length";
import { editSelection } from "../src/lib/editor/mutations";
import { migrationSentence } from "../src/lib/editor/migration";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import { deletePart, extractProjectParts, loadSavedParts, savePart, savedPartNode } from "../src/lib/ast/pieces/userParts";
import { RunLog, toParts, toThreadMessage, type RunEvent } from "../src/lib/agent/dispatcher";
import { abandonedClones, classifyCloneFailure, looksLikeProject, packageManagerFor, reduce, type ImportState } from "../src/lib/import/state";
import type { ForgeNode, ForgeProject } from "../src/lib/ast/types";
import { PIECE_KINDS, PIECE_COUNT, configurePartsLoader, loadAllKinds, searchKinds, type PieceKind } from "../src/lib/ast/pieces/index";
import { readFileSync } from "node:fs";
configurePartsLoader(async (kindId) => JSON.parse(readFileSync(`public/parts/${kindId}.json`, "utf8")));
const ALL_KINDS: PieceKind[] = await loadAllKinds();
const allPieces = () => ALL_KINDS.flatMap((kind) => kind.variants.map((variant) => ({ kind, variant })));
import { adoptInto, adoptPart, DEFAULT_THEME, themeOf, type ForgeTheme } from "../src/lib/ast/theme";
import { renderHtml } from "../src/lib/render-html";
import { detectFramework } from "../src/lib/import/framework";
import { resolveProgram, safeJoin } from "../src/lib/server/shell";
import { runWrite } from "../src/lib/agent/writeTools";
import path from "node:path";
import { runRead, screens, type ToolContext } from "../src/lib/agent/tools";
import { MAX_EXTRA_PASSES, PAGE_STEP_BUDGET, afterStep, pageFilled, passBudget, passEnd, startPlan, type PlanRun } from "../src/lib/agent/plan";
import { runWithPlan } from "../src/lib/agent/run";
import type { WireMessage } from "../src/lib/agent/provider";
import { runWrite } from "../src/lib/agent/writeTools";
import { readBodyLimited } from "../src/lib/server/body";

let passed = 0;
const t = async (name: string, fn: () => void | Promise<void>) => { await fn(); passed++; console.log("ok  ", name); };

await t("catalog templates have unique ids", () => {
  assert.ok(TEMPLATE_CATALOG.length > 200);
  assert.equal(new Set(TEMPLATE_CATALOG.map((x) => x.id)).size, TEMPLATE_CATALOG.length);
});
await t("every template validates, survives sanitising unchanged in size, and exports", async () => {
  for (const tpl of TEMPLATE_CATALOG) {
    const ast = (await buildCatalogTemplate(tpl.id))!;
    assert.deepEqual(validateNode(ast), [], tpl.name);
    const safe = sanitizeNode(ast)!;
    assert.equal(countNodes(safe), countNodes(ast), `${tpl.name} lost nodes in sanitising`);
    const files = generateProjectFiles({ id: "x", name: tpl.name, ast } as never);
    assert.ok(files.some((f) => f.path === "app/page.tsx"), tpl.name);
  }
});
await t("template node ids are unique within each template", async () => {
  for (const tpl of TEMPLATE_CATALOG) {
    const ids: string[] = [];
    (function w(n: ForgeNode) { ids.push(n.id); n.children.forEach(w); })((await buildCatalogTemplate(tpl.id))!);
    assert.equal(new Set(ids).size, ids.length, tpl.name);
  }
});
await t("every template has no inert buttons", async () => {
  for (const tpl of TEMPLATE_CATALOG) (function w(n: ForgeNode) {
    if (n.type === "Button") assert.ok(n.props.go || n.props.toggle || n.props.set || n.props.sendFeed, `${tpl.name}: ${n.props.text}`);
    n.children.forEach(w);
  })((await buildCatalogTemplate(tpl.id))!);
});
await t("five or more projects keep an ordered canvas working set capped at eight", () => {
  const initial = Array.from({ length: 8 }, (_, index) => `p${index + 1}`);
  const promoted = promoteOpenProject(initial, "p9");
  assert.equal(MAX_OPEN_PROJECTS, 8);
  assert.equal(promoted.openIds.length, 8);
  assert.deepEqual(promoted.openIds, ["p9", "p1", "p2", "p3", "p4", "p5", "p6", "p7"]);
  assert.equal(promoted.evictedId, "p8");
  assert.deepEqual(restoreOpenProjects(["p1", "missing", "p1", "p2"], ["p1", "p2", "p3"], "p3"), ["p3", "p1", "p2"]);
  assert.deepEqual(closeOpenProject(["p1", "p2", "p3"], "p1", "p1"), { openIds: ["p2", "p3"], activeProjectId: "p2" });
});
await t("import reads stay inside the chosen folder, including same-prefix siblings and symlinks", async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), "sdex-import-path-"));
  const root = path.join(temp, "project");
  const sibling = path.join(temp, "project-neighbor");
  try {
    await mkdir(path.join(root, "src"), { recursive: true });
    await mkdir(path.join(root, "certificates"), { recursive: true });
    await mkdir(path.join(root, ".forge-data", "sessions"), { recursive: true });
    await mkdir(sibling, { recursive: true });
    await writeFile(path.join(root, "src", "index.ts"), "inside project");
    await writeFile(path.join(root, ".env.local"), "E2E_FAKE_TOKEN=not-a-real-secret");
    await writeFile(path.join(root, "certificates", "private.pem"), "example key text, not a real key");
    await writeFile(path.join(root, "LICENSE"), "license without an extension");
    await writeFile(path.join(root, ".forge-data", "sessions", "local.json"), "runtime session data");
    await writeFile(path.join(sibling, "secret.ts"), "neighbor secret");
    await symlink(path.join(sibling, "secret.ts"), path.join(root, "outside-link.ts"));
    await symlink(path.join(root, "src", "index.ts"), path.join(root, "inside-link.ts"));
    assert.equal(await readImportedFile(root, "src/index.ts"), "inside project");
    assert.equal(await readImportedFile(root, "../project-neighbor/secret.ts"), null);
    assert.equal(await readImportedFile(root, "outside-link.ts"), null);
    assert.equal(await readImportedFile(root, "inside-link.ts"), "inside project");
    const previousDataDir = process.env.FORGE_DATA_DIR;
    process.env.FORGE_DATA_DIR = path.join(root, ".forge-data");
    let files: string[];
    try {
      assert.deepEqual(await listFiles(path.join(root, ".forge-data")), [], "SDEX's local runtime root is not an importable project source");
      files = await listFiles(root);
    } finally {
      if (previousDataDir === undefined) delete process.env.FORGE_DATA_DIR;
      else process.env.FORGE_DATA_DIR = previousDataDir;
    }
    assert.ok(files.includes("inside-link.ts"));
    assert.ok(files.includes(".env.local"), "a hidden project config file remains visible");
    assert.ok(files.includes("certificates/private.pem"), "a sensitive-extension text file remains visible");
    assert.ok(files.includes("LICENSE"), "a file without an extension remains visible");
    assert.ok(!files.some((file) => file.startsWith(".forge-data/")), "SDEX's actual local runtime/session directory is not project source");
    assert.equal(await readImportedFile(root, ".env.local"), "E2E_FAKE_TOKEN=not-a-real-secret");
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
await t("import inspection preserves sensitive text and reports binary, invalid UTF-8, and oversized paths", async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), "sdex-import-inspect-"));
  try {
    await writeFile(path.join(temp, ".env.production"), "FAKE_PRIVATE_TOKEN=visible-to-the-owner");
    await writeFile(path.join(temp, "private.pem"), "example private-key text");
    await writeFile(path.join(temp, "picture.dat"), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00]));
    await writeFile(path.join(temp, "broken.txt"), Buffer.from([0xff, 0xfe, 0xfd]));
    await writeFile(path.join(temp, "large.txt"), "x".repeat(MAX_CODE_FILE_BYTES + 1));
    assert.deepEqual(await inspectImportedFile(temp, ".env.production"), { ok: true, text: "FAKE_PRIVATE_TOKEN=visible-to-the-owner" });
    assert.deepEqual(await inspectImportedFile(temp, "private.pem"), { ok: true, text: "example private-key text" });
    assert.deepEqual(await inspectImportedFile(temp, "picture.dat"), { ok: false, reason: "binary" });
    assert.deepEqual(await inspectImportedFile(temp, "broken.txt"), { ok: false, reason: "invalid-utf8" });
    assert.deepEqual(await inspectImportedFile(temp, "large.txt"), { ok: false, reason: "file-too-large" });
    assert.deepEqual(await inspectImportedFile(temp, "../outside.txt"), { ok: false, reason: "unsafe-path" });
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
await t("a user-selected local project folder remains importable", async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), "sdex-local-import-"));
  try {
    await mkdir(path.join(temp, "app"), { recursive: true });
    await writeFile(path.join(temp, "package.json"), JSON.stringify({ name: "local-project", dependencies: { next: "16.0.0" } }));
    await writeFile(path.join(temp, "app", "page.tsx"), "export default function Page() { return null; }");
    const result = await importFolder(temp);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.source.kind, "folder");
      assert.ok(result.files.includes("app/page.tsx"));
      assert.equal(result.framework, "Next.js");
    }
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
await t("Code overrides are the exact file contents stored in a project ZIP", async () => {
  const ast: ForgeNode = { id: "page", type: "Page", name: "Page", props: {}, style: {}, children: [] };
  const project = { id: "zip-test", name: "ZIP test", ast } as ForgeProject;
  const generated = generateProjectFiles(project);
  const target = generated.find((file) => file.path === "app/page.tsx");
  assert.ok(target, "the generated project has an app page");
  const editedContent = `${target.content}\n// code editor override`;
  const customContent = "export const customValue = 42;\n";
  assert.equal(isSafeProjectFilePath("components/Custom.tsx"), true);
  assert.equal(isSafeProjectFilePath(".env.local"), true);
  assert.equal(isSafeProjectFilePath("certificates/private.pem"), true);
  assert.equal(isSafeProjectFilePath("scripts/extensionless"), true);
  assert.equal(isSafeProjectFilePath("../outside.tsx"), false);
  assert.equal(isSafeProjectFilePath("node_modules/pkg/file.ts"), true, "path validation does not hide an explicitly user-added file by folder name");
  const effective = applyCodeOverrides(generated, {
    [target.path]: editedContent,
    "components/Custom.tsx": customContent,
    ".env.local": "E2E_FAKE_TOKEN=not-a-real-secret",
    "certificates/private.pem": "example key text, not a real key",
    "scripts/extensionless": "plain text without an extension",
    "../outside.tsx": "not exported",
  });
  assert.equal(effective.find((file) => file.path === "components/Custom.tsx")?.content, customContent);
  assert.equal(effective.find((file) => file.path === ".env.local")?.content, "E2E_FAKE_TOKEN=not-a-real-secret");
  assert.equal(effective.find((file) => file.path === "certificates/private.pem")?.content, "example key text, not a real key");
  assert.equal(effective.find((file) => file.path === "scripts/extensionless")?.content, "plain text without an extension");
  assert.equal(effective.some((file) => file.path === "../outside.tsx"), false);
  const blob = await buildProjectZip(project, effective);
  const { default: JSZip } = await import("jszip");
  const archive = await JSZip.loadAsync(blob);
  assert.equal(await archive.file(target.path)!.async("string"), editedContent);
  assert.equal(await archive.file("components/Custom.tsx")!.async("string"), customContent);
  const unchanged = generated.find((file) => file.path !== target.path)!;
  assert.equal(await archive.file(unchanged.path)!.async("string"), unchanged.content);
});
await t("saved project Code files export with the project and unsafe or oversized files are rejected atomically", async () => {
  const ast: ForgeNode = { id: "saved-code-page", type: "Page", name: "Page", props: {}, style: {}, children: [] };
  const generated = generateProjectFiles({ id: "saved-code-test", name: "Saved code", ast } as ForgeProject);
  const page = generated.find((file) => file.path === "app/page.tsx")!;
  const savedBody = `${page.content}\n// persisted with project`;
  const addedSource = "export const serverOnly = 'saved';\n";
  const project: ForgeProject = {
    id: "saved-code-test",
    name: "Saved code",
    ast,
    codeFiles: {
      "app/page.tsx": savedBody,
      "components/ServerOnly.tsx": addedSource,
      ".env.local": "E2E_FAKE_TOKEN=not-a-real-secret",
      "certificates/private.pem": "example key text, not a real key",
      "scripts/extensionless": "plain text without an extension",
    },
  };
  const files = getProjectExportFiles(project);
  assert.equal(files.find((file) => file.path === "app/page.tsx")?.content, savedBody);
  assert.equal(files.find((file) => file.path === "components/ServerOnly.tsx")?.content, addedSource);
  assert.equal(files.find((file) => file.path === ".env.local")?.content, "E2E_FAKE_TOKEN=not-a-real-secret");
  const blob = await buildProjectZip(project);
  const { default: JSZip } = await import("jszip");
  const archive = await JSZip.loadAsync(blob);
  assert.equal(await archive.file("app/page.tsx")!.async("string"), savedBody);
  assert.equal(await archive.file("components/ServerOnly.tsx")!.async("string"), addedSource);
  assert.equal(await archive.file(".env.local")!.async("string"), "E2E_FAKE_TOKEN=not-a-real-secret");
  assert.equal(await archive.file("certificates/private.pem")!.async("string"), "example key text, not a real key");
  assert.equal(await archive.file("scripts/extensionless")!.async("string"), "plain text without an extension");

  assert.deepEqual(sanitizeProjectCodeFiles({ "components/Good.tsx": "ok" }), { files: { "components/Good.tsx": "ok" }, bytes: 2 });
  assert.deepEqual(sanitizeProjectCodeFiles({ ".env.local": "E2E_FAKE_TOKEN=not-a-real-secret", "private.pem": "not-real" })?.files, { ".env.local": "E2E_FAKE_TOKEN=not-a-real-secret", "private.pem": "not-real" });
  assert.equal(sanitizeProjectCodeFiles({ "../outside.tsx": "no" }), null);
  assert.equal(sanitizeProjectCodeFiles({ "node_modules/pkg.ts": "explicit project file" })?.files["node_modules/pkg.ts"], "explicit project file");
  assert.equal(sanitizeProjectCodeFiles({ "components/Bad.tsx": "x".repeat(MAX_CODE_FILE_BYTES + 1) }), null);
  assert.equal(sanitizeProjectCodeFiles(Object.fromEntries(Array.from({ length: MAX_CODE_FILES_PER_PROJECT + 1 }, (_, index) => [`src/f${index}.ts`, "x"]))), null);
  assert.equal(sanitizeProjectCodeFiles({ "src/a.ts": "x".repeat(900_000), "src/b.ts": "x".repeat(900_000), "src/c.ts": "x".repeat(700_001) }), null);
  const issues = { "assets/logo.png": "binary", "secrets/invalid.txt": "invalid-utf8", "my\\literal-name.ts": "unsupported-path" } as const;
  assert.deepEqual(sanitizeProjectCodeIssues(issues), issues, "non-editable paths remain visible, including names that cannot be ZIP paths");
  assert.equal(sanitizeProjectCodeIssues({ "../outside.ts": "binary" }), null);
  const restored = sanitizeProject({ ...project, codeFileIssues: issues });
  assert.deepEqual(restored.codeFiles, project.codeFiles, "sensitive source text survives project sanitising");
  assert.deepEqual(restored.codeFileIssues, issues, "non-editable file reasons survive save/restore sanitising");
  const apiFiles = exportApiProjectFiles({ id: project.id, name: project.name, ast, codeFiles: project.codeFiles } as never);
  assert.equal(apiFiles.find((file) => file.path === "app/page.tsx")?.content, savedBody, "API export uses the user's saved edit instead of generated source");
  assert.equal(apiFiles.find((file) => file.path === ".env.local")?.content, "E2E_FAKE_TOKEN=not-a-real-secret", "API export includes sensitive text added by the user");
});
await t("import body size ceiling counts actual streamed bytes as well as the declared size", async () => {
  assert.equal(await readBodyLimited(new Request("http://localhost", { method: "POST", headers: { "content-length": "20" }, body: "{}" }), 10), null);
  assert.equal(await readBodyLimited(new Request("http://localhost", { method: "POST", body: "12345678901" }), 10), null);
  assert.equal(await readBodyLimited(new Request("http://localhost", { method: "POST", body: "{\"ok\":true}" }), 32), "{\"ok\":true}");
});
await t("static literal code edits sync per project, regenerate after Design edits, and reject unsupported edits safely", () => {
  const makeProject = (id: string, heading: string): ForgeProject => ({
    id,
    name: id,
    ast: {
      id: `${id}-page`, type: "Page", name: "Page", props: {}, style: {}, children: [{
        id: `${id}-section`, type: "Section", name: "Hero", props: {}, style: { display: "flex", padding: "20px" }, children: [{
          id: `${id}-heading`, type: "Heading", name: "Title", props: { text: heading, level: "h1" }, style: { fontSize: "32px", color: "#ffffff" }, children: [],
        }],
      }],
    },
  });
  const projectA = makeProject("code-sync-a", "A original");
  const projectB = makeProject("code-sync-b", "B original");
  const sourceA = generateProjectFiles(projectA).find((file) => file.path === "components/Hero.tsx")!;
  const sourceB = generateProjectFiles(projectB).find((file) => file.path === "components/Hero.tsx")!;
  const editedA = sourceA.content.replace("A original", "A from code");
  const syncedA = syncCodeEditsToCanvas(projectA, { [sourceA.path]: editedA });
  assert.equal(syncedA.ok, true);
  if (!syncedA.ok) return;
  assert.equal(findNode(syncedA.project.ast, "code-sync-a-heading")?.props.text, "A from code");
  assert.equal(findNode(projectB.ast, "code-sync-b-heading")?.props.text, "B original", "syncing Project A must not touch Project B");
  assert.equal(generateProjectFiles(syncedA.project).find((file) => file.path === sourceA.path)?.content, editedA);

  const designEditedAst = updateNode(syncedA.project.ast, "code-sync-a-heading", (node) => ({ ...node, props: { ...node.props, text: "A from Design" } }));
  const designEditedCode = generateProjectFiles({ ...syncedA.project, ast: designEditedAst }).find((file) => file.path === sourceA.path)?.content ?? "";
  assert.ok(designEditedCode.includes("A from Design"), "a later Design edit must be reflected by generated code");

  const styleCases = [
    { key: "background", from: "#ffffff", to: "#f4f4f4", design: "#f1f1f1", token: (value: string) => `bg-[${value}]` },
    { key: "color", from: "#111111", to: "#222222", design: "#333333", token: (value: string) => `text-[${value}]` },
    { key: "fontSize", from: "16px", to: "18px", design: "20px", token: (value: string) => `text-[${value}]` },
    { key: "padding", from: "12px", to: "16px", design: "18px", token: (value: string) => `p-[${value}]` },
    { key: "gap", from: "8px", to: "12px", design: "14px", token: (value: string) => `gap-[${value}]` },
    { key: "width", from: "100%", to: "90%", design: "80%", token: (value: string) => `w-[${value}]` },
  ];
  for (const item of styleCases) {
    const styleProject: ForgeProject = {
      id: `style-${item.key}`, name: `Style ${item.key}`,
      ast: { id: `page-${item.key}`, type: "Page", name: "Page", props: {}, style: {}, children: [{
        id: `section-${item.key}`, type: "Section", name: "Styled", props: {}, style: { [item.key]: item.from }, children: [{
          id: `heading-${item.key}`, type: "Heading", name: "Title", props: { text: "Visible" }, style: {}, children: [],
        }],
      }] },
    };
    const otherProject = { ...styleProject, id: `${styleProject.id}-other`, name: `Other ${item.key}` };
    const generated = generateProjectFiles(styleProject).find((file) => file.path === "components/Styled.tsx")!;
    const edited = generated.content.replace(item.token(item.from), item.token(item.to));
    assert.notEqual(edited, generated.content, `${item.key} test changes a generated class`);
    const synced = syncCodeEditsToCanvas(styleProject, { [generated.path]: edited });
    assert.equal(synced.ok, true, `${item.key} Code→Design: ${synced.ok ? "" : synced.message}`);
    if (!synced.ok) continue;
    assert.equal(findNode(synced.project.ast, `section-${item.key}`)?.style[item.key], item.to, `${item.key} Code→Design value`);
    assert.equal(findNode(styleProject.ast, `section-${item.key}`)?.style[item.key], item.from, `${item.key} sync must not mutate the source project`);
    assert.equal(findNode(otherProject.ast, `section-${item.key}`)?.style[item.key], item.from, `${item.key} sync must not affect another project`);
    assert.equal(generateProjectFiles(synced.project).find((file) => file.path === generated.path)?.content, edited, `${item.key} Code round-trip remains exact`);

    const designAst = updateNode(synced.project.ast, `section-${item.key}`, (node) => ({ ...node, style: { ...node.style, [item.key]: item.design } }));
    const designCode = generateProjectFiles({ ...synced.project, ast: designAst }).find((file) => file.path === generated.path)?.content ?? "";
    assert.ok(designCode.includes(item.token(item.design)), `${item.key} Design→Code class`);
  }

  const expandedStyleCases = [
    { key: "display", from: "block", to: "grid", oldToken: "block", newToken: "grid" },
    { key: "flexDirection", from: "row", to: "column", oldToken: "flex-row", newToken: "flex-col" },
    { key: "alignItems", from: "center", to: "flex-start", oldToken: "items-center", newToken: "items-start" },
    { key: "justifyContent", from: "center", to: "space-between", oldToken: "justify-center", newToken: "justify-between" },
    { key: "flexWrap", from: "nowrap", to: "wrap", oldToken: "flex-nowrap", newToken: "flex-wrap" },
    { key: "textAlign", from: "left", to: "center", oldToken: "text-left", newToken: "text-center" },
    { key: "overflow", from: "auto", to: "hidden", oldToken: "overflow-auto", newToken: "overflow-hidden" },
    { key: "position", from: "relative", to: "absolute", oldToken: "relative", newToken: "absolute" },
    { key: "flex", from: "1", to: "auto", oldToken: "flex-1", newToken: "flex-auto" },
    { key: "cursor", from: "default", to: "pointer", oldToken: "cursor-default", newToken: "cursor-pointer" },
    { key: "whiteSpace", from: "normal", to: "nowrap", oldToken: "whitespace-normal", newToken: "whitespace-nowrap" },
    { key: "objectFit", from: "cover", to: "contain", oldToken: "object-cover", newToken: "object-contain" },
    { key: "borderWidth", from: "1px", to: "2px", oldToken: "border-[1px]", newToken: "border-[2px]" },
    { key: "borderRadius", from: "4px", to: "8px", oldToken: "rounded-[4px]", newToken: "rounded-[8px]" },
    { key: "paddingX", from: "10px", to: "12px", oldToken: "px-[10px]", newToken: "px-[12px]" },
    { key: "margin", from: "4px", to: "8px", oldToken: "m-[4px]", newToken: "m-[8px]" },
    { key: "height", from: "80px", to: "96px", oldToken: "h-[80px]", newToken: "h-[96px]" },
    { key: "fontFamily", from: "Inter, sans-serif", to: "Arial, sans-serif", oldToken: "[font-family:Inter,_sans-serif]", newToken: "[font-family:Arial,_sans-serif]" },
    { key: "fontWeight", from: "500", to: "700", oldToken: "font-[500]", newToken: "font-[700]" },
    { key: "lineHeight", from: "1.4", to: "1.6", oldToken: "leading-[1.4]", newToken: "leading-[1.6]" },
    { key: "letterSpacing", from: "0.02em", to: "0.04em", oldToken: "tracking-[0.02em]", newToken: "tracking-[0.04em]" },
    { key: "direction", from: "ltr", to: "rtl", oldToken: "[direction:ltr]", newToken: "[direction:rtl]" },
    { key: "opacity", from: "0.5", to: "0.75", oldToken: "opacity-[0.5]", newToken: "opacity-[0.75]" },
    { key: "top", from: "0px", to: "4px", oldToken: "top-[0px]", newToken: "top-[4px]" },
    { key: "boxShadow", from: "0 1px 2px rgba(0,0,0,.1)", to: "0 2px 4px rgba(0,0,0,.2)", oldToken: "shadow-[0_1px_2px_rgba(0,0,0,.1)]", newToken: "shadow-[0_2px_4px_rgba(0,0,0,.2)]" },
    { key: "backdropFilter", from: "blur(4px)", to: "blur(8px)", oldToken: "backdrop-blur-[blur(4px)]", newToken: "backdrop-blur-[blur(8px)]" },
    { key: "gridColumns", from: "2", to: "3", oldToken: "grid-cols-2", newToken: "grid-cols-3" },
  ];
  for (const item of expandedStyleCases) {
    const expandedProject: ForgeProject = {
      id: `expanded-${item.key}`, name: `Expanded ${item.key}`,
      ast: { id: `page-expanded-${item.key}`, type: "Page", name: "Page", props: {}, style: {}, children: [{
        id: `section-expanded-${item.key}`, type: "Section", name: "Expanded", props: {}, style: { [item.key]: item.from }, children: [],
      }] },
    };
    const generated = generateProjectFiles(expandedProject).find((file) => file.path === "components/Expanded.tsx")!;
    const edited = generated.content.replace(item.oldToken, item.newToken);
    assert.notEqual(edited, generated.content, `${item.key} expanded test changes one class`);
    const synced = syncCodeEditsToCanvas(expandedProject, { [generated.path]: edited });
    assert.equal(synced.ok, true, `${item.key} expanded Code→Design: ${synced.ok ? "" : synced.message}`);
    if (!synced.ok) continue;
    assert.equal(findNode(synced.project.ast, `section-expanded-${item.key}`)?.style[item.key], item.to, `${item.key} expanded AST value`);
    assert.equal(generateProjectFiles(synced.project).find((file) => file.path === generated.path)?.content, edited, `${item.key} expanded source round-trip`);
  }

  const propsProject: ForgeProject = {
    id: "code-sync-props", name: "Code sync props",
    ast: { id: "code-sync-props-page", type: "Page", name: "Page", props: {}, style: {}, children: [{
      id: "code-sync-props-section", type: "Section", name: "Assets", props: {}, style: {}, children: [
        { id: "code-sync-props-heading", type: "Heading", name: "Title", props: { text: "Visual", level: "h1" }, style: {}, children: [] },
        { id: "code-sync-props-image", type: "Image", name: "Cover", props: { src: "/brandimg/old.png", alt: "Old cover" }, style: { width: "120px" }, children: [] },
      ],
    }] },
  };
  const propsFile = generateProjectFiles(propsProject).find((file) => file.path === "components/Assets.tsx")!;
  const propsEdit = propsFile.content
    .replace("<h1", "<h3")
    .replace("</h1>", "</h3>")
    .replace('src="/brandimg/old.png"', 'src="/brandimg/new.png"')
    .replace('alt="Old cover"', 'alt="Updated cover"');
  const propsSync = syncCodeEditsToCanvas(propsProject, { [propsFile.path]: propsEdit });
  assert.equal(propsSync.ok, true, `heading and image properties: ${propsSync.ok ? "" : propsSync.message}`);
  if (propsSync.ok) {
    assert.equal(findNode(propsSync.project.ast, "code-sync-props-heading")?.props.level, "h3");
    assert.equal(findNode(propsSync.project.ast, "code-sync-props-image")?.props.src, "/brandimg/new.png");
    assert.equal(findNode(propsSync.project.ast, "code-sync-props-image")?.props.alt, "Updated cover");
    assert.equal(generateProjectFiles(propsSync.project).find((file) => file.path === propsFile.path)?.content, propsEdit, "heading and image edits round-trip exactly");
    const designAfter = updateNode(propsSync.project.ast, "code-sync-props-image", (node) => ({ ...node, props: { ...node.props, alt: "Design alt" } }));
    assert.ok(generateProjectFiles({ ...propsSync.project, ast: designAfter }).find((file) => file.path === propsFile.path)?.content.includes('alt="Design alt"'), "a later Design edit regenerates changed image attributes");
  }
  const dynamicImage = propsEdit.replace('src="/brandimg/new.png"', 'src={imageUrl}');
  assert.equal(syncCodeEditsToCanvas(propsProject, { [propsFile.path]: dynamicImage }).ok, false, "dynamic image source stays code-only");
  const unsafeImage = propsEdit.replace('src="/brandimg/new.png"', 'src="javascript:alert(1)"');
  assert.equal(syncCodeEditsToCanvas(propsProject, { [propsFile.path]: unsafeImage }).ok, false, "unsafe image source is rejected");

  const multiStyleEdit = sourceA.content
    .replace("text-[32px]", "text-[34px]")
    .replace("text-[#ffffff]", "text-[#dddddd]")
    .replace("p-[20px]", "p-[24px]");
  const multiStyleSync = syncCodeEditsToCanvas(projectA, { [sourceA.path]: multiStyleEdit });
  assert.equal(multiStyleSync.ok, true, `multiple class edits on a block: ${multiStyleSync.ok ? "" : multiStyleSync.message}`);
  if (multiStyleSync.ok) {
    assert.equal(findNode(multiStyleSync.project.ast, "code-sync-a-heading")?.style.fontSize, "34px");
    assert.equal(findNode(multiStyleSync.project.ast, "code-sync-a-heading")?.style.color, "#dddddd");
    assert.equal(findNode(multiStyleSync.project.ast, "code-sync-a-section")?.style.padding, "24px");
  }

  const unsupportedStyle = editedA.replace("text-[32px]", "text-[34px]").replace("text-[#ffffff]", "text-[#ffffff] rounded-[12px] animate-pulse");
  const rejectedStyle = syncCodeEditsToCanvas(projectA, { [sourceA.path]: unsupportedStyle });
  assert.equal(rejectedStyle.ok, false);
  assert.deepEqual(projectA, makeProject("code-sync-a", "A original"), "unsupported edits must leave the original project unchanged");
  assert.ok(unsupportedStyle.includes("text-[34px]"), "the caller still owns the unchanged code override on rejection");

  const dynamicText = editedA.replace("A from code", "{dynamicValue}");
  const rejectedExpression = syncCodeEditsToCanvas(projectA, { [sourceA.path]: dynamicText });
  assert.equal(rejectedExpression.ok, false, "dynamic JSX must be rejected instead of flattened into the canvas");

  const stableProject = structuredClone(projectA);
  const structuralEdit = editedA.replace("</section>", "<aside>New child</aside></section>");
  const preservedOverrides = { [sourceA.path]: structuralEdit };
  const rejectedStructure = syncCodeEditsToCanvas(projectA, preservedOverrides);
  assert.equal(rejectedStructure.ok, false, "adding a visual child outside the existing model must be rejected atomically");
  assert.deepEqual(projectA, stableProject, "rejected structural edits must not mutate the source AST");
  assert.equal(preservedOverrides[sourceA.path], structuralEdit, "rejection must leave the user's code override intact");

  const partialProject: ForgeProject = {
    ...projectA,
    ast: { ...projectA.ast, children: [...projectA.ast.children, {
      id: "code-sync-footer", type: "Section", name: "Footer", props: {}, style: {}, children: [
        { id: "code-sync-footer-heading", type: "Heading", name: "Footer title", props: { text: "Footer original", level: "h2" }, style: {}, children: [] },
      ],
    }] },
  };
  const partialFiles = generateProjectFiles(partialProject);
  const heroPath = "components/Hero.tsx";
  const footerPath = "components/Footer.tsx";
  const footerSource = partialFiles.find((file) => file.path === footerPath)!.content;
  const footerStructuralEdit = footerSource.replace("</section>", "<aside>New child</aside>\n    </section>");
  const pageOverride = `${partialFiles.find((file) => file.path === "app/page.tsx")!.content}\n// custom page code`;
  const partial = syncCodeEditsToCanvasByFile(partialProject, {
    [heroPath]: partialFiles.find((file) => file.path === heroPath)!.content.replace("A original", "A from code"),
    [footerPath]: footerStructuralEdit,
    "app/page.tsx": pageOverride,
  });
  assert.deepEqual(partial.syncedPaths, [heroPath], "a supported section syncs independently");
  assert.ok(partial.retainedPaths.includes(footerPath), "unsupported structure remains in its source file");
  assert.ok(partial.retainedPaths.includes("app/page.tsx"), "custom non-section code remains in its source file");
  assert.equal(findNode(partial.project.ast, "code-sync-a-heading")?.props.text, "A from code");
  assert.equal(findNode(partialProject.ast, "code-sync-a-heading")?.props.text, "A original", "partial sync does not mutate the original project");
  assert.equal(partial.reasons[footerPath]?.includes("No visual changes were applied"), true);

  const invalidSyntax = editedA.replace("A from code", "{unfinished");
  const rejectedSyntax = syncCodeEditsToCanvas(projectA, { [sourceA.path]: invalidSyntax });
  assert.equal(rejectedSyntax.ok, false, "syntactically invalid TSX must not reach the visual model");
  assert.deepEqual(projectA, stableProject, "syntax errors must not partially mutate the AST");
  assert.deepEqual(projectB, makeProject("code-sync-b", "B original"), "rejected sync must not leak into another project");
});
await t("dangerous values are rejected or cleaned", () => {
  assert.equal(safeImageSrc("javascript:alert(1)"), "");
  const bad: ForgeNode = { id: "a", type: "Heading", name: "x", props: { level: "script onload=1", onClick: "1" }, style: { color: "javascript:x" }, children: [] };
  assert.ok(validateNode(bad).length > 0);
  const clean = sanitizeNode(bad)!;
  assert.equal(clean.style.color, "");
  assert.equal(clean.props.onClick, "1"); // allowed key but never emitted: codegen is an allowlist
  const out = generateProjectFiles({ id: "p", name: "p", ast: { id: "r", type: "Page", name: "P", props: {}, style: {}, children: [bad] } } as never);
  assert.ok(!out.map((f) => f.content).join("\n").includes("onload"));
  assert.ok(!out.map((f) => f.content).join("\n").includes("onClick"));
});
await t("AST validation rejects duplicate ids and safely bounds deeply nested input", () => {
  const duplicate: ForgeNode = {
    id: "duplicate-root", type: "Page", name: "Duplicate", props: {}, style: {}, children: [
      { id: "same-id", type: "Text", name: "First", props: {}, style: {}, children: [] },
      { id: "same-id", type: "Text", name: "Second", props: {}, style: {}, children: [] },
    ],
  };
  assert.ok(validateNode(duplicate).some((issue) => issue.problem.includes("duplicate id same-id")));

  const deepAst: ForgeNode = { id: "deep-0", type: "Page", name: "Deep", props: {}, style: {}, children: [] };
  let cursor = deepAst;
  for (let index = 1; index <= 25_000; index += 1) {
    const child: ForgeNode = { id: `deep-${index}`, type: "Section", name: `Depth ${index}`, props: {}, style: {}, children: [] };
    cursor.children.push(child);
    cursor = child;
  }
  const result = validateProject({ name: "Deep input", ast: deepAst });
  assert.equal(result.ok, false);
  assert.ok(result.nodes > 20_000, "the node limit is reported without recursively counting the whole tree");
  assert.ok(result.issues.some((issue) => issue.problem.includes("deeper than 64")));
  assert.ok(result.issues.some((issue) => issue.problem.includes("more than 20000 nodes")));
});
await t("downloaded templates enforce byte size and AST structure", () => {
  const tree: ForgeNode = { id: "source-root", type: "Page", name: "Imported", props: {}, style: {}, children: [] };
  const serialize = (node: ForgeNode) => JSON.stringify({ format: "sdex-studio/template", version: 1, name: "Imported template", tree: node });
  const accepted = parseTemplateFile(serialize(tree));
  assert.ok(!("error" in accepted), "a valid template can be opened");
  if ("error" in accepted) throw new Error(accepted.error);
  assert.equal(accepted.name, "Imported template");
  assert.deepEqual(validateNode(accepted.node), [], "the accepted template remains structurally valid");

  const duplicateTree: ForgeNode = { ...tree, children: [
    { id: "source-root", type: "Text", name: "Duplicate", props: {}, style: {}, children: [] },
  ] };
  const invalid = parseTemplateFile(serialize(duplicateTree));
  assert.ok("error" in invalid, "a duplicate-id tree is rejected before import");
  if ("error" in invalid) assert.match(invalid.error, /duplicate id/);

  const tooManyCharacters = parseTemplateFile(" ".repeat(MAX_TEMPLATE_FILE_BYTES + 1));
  assert.ok("error" in tooManyCharacters);
  if ("error" in tooManyCharacters) assert.match(tooManyCharacters.error, /too large/);

  const tooManyUtf8Bytes = parseTemplateFile("\u{1F680}".repeat(6_000_000));
  assert.ok("error" in tooManyUtf8Bytes, "the UTF-8 byte cap rejects multibyte text under the code-unit cap");
  if ("error" in tooManyUtf8Bytes) assert.match(tooManyUtf8Bytes.error, /too large/);
});
await t("multi-screen templates export one route per screen with links", async () => {
  // No template is named here on purpose: the catalog changes, and a test that pins one name stops
  // testing anything the moment that name is retired. Any template with five or more screens counts.
  let checked = 0;
  for (const tpl of TEMPLATE_CATALOG) {
    const ast = (await buildCatalogTemplate(tpl.id))!;
    const files = generateProjectFiles({ id: "n", name: tpl.name, ast } as never);
    const pages = files.filter((f) => /^app\/(.+\/)?page\.tsx$/.test(f.path));
    if (pages.length < 5) continue;
    assert.ok(pages.some((f) => f.content.includes("next/link")), tpl.name);
    checked += 1;
    if (checked >= 3) break;
  }
  assert.ok(checked > 0, "no multi-screen template in the catalog to check");
});
await t("grouping two blocks that are not neighbours is undone into their own slots", () => {
  const leaf = (id: string): ForgeNode => ({ id, type: "Text", name: id, props: { text: id }, style: {}, children: [] });
  const page: ForgeNode = { id: "page", type: "Page", name: "Page", props: {}, style: {}, children: ["a", "b", "c", "d", "e"].map(leaf) };

  const grouped = groupNodes(page, ["b", "d"], () => "grp_1");
  if ("error" in grouped) assert.fail(grouped.error);
  // The group takes the first slot; the blocks that sat between them keep their relative order.
  assert.deepEqual(grouped.ast.children.map((c) => c.id), ["a", "grp_1", "c", "e"]);
  assert.deepEqual(findNode(grouped.ast, "grp_1")!.children.map((c) => c.id), ["b", "d"]);

  const back = ungroupNode(grouped.ast, "grp_1");
  if ("error" in back) assert.fail(back.error);
  assert.deepEqual(back.ast.children.map((c) => c.id), ["a", "b", "c", "d", "e"]);

  // The record of those slots is part of the document, so it survives a save and a reload.
  const safe = sanitizeNode(grouped.ast)!;
  assert.deepEqual(findNode(safe, "grp_1")!.origin, { parentId: "page", order: ["a", "b", "c", "d", "e"] });
  const afterSave = ungroupNode(safe, "grp_1");
  if ("error" in afterSave) assert.fail(afterSave.error);
  assert.deepEqual(afterSave.ast.children.map((c) => c.id), ["a", "b", "c", "d", "e"]);

  // A group with no record (or one dragged somewhere else) still ungroups, in its own order.
  const orphan = { ...grouped.ast, children: grouped.ast.children.map((c) => (c.id === "grp_1" ? { ...c, origin: undefined } : c)) };
  const plain = ungroupNode(orphan, "grp_1");
  if ("error" in plain) assert.fail(plain.error);
  assert.deepEqual(plain.ast.children.map((c) => c.id), ["a", "b", "d", "c", "e"]);
});
await t("moving a selection takes all of it, in document order, in one change", () => {
  const leaf = (id: string): ForgeNode => ({ id, type: "Text", name: id, props: { text: id }, style: {}, children: [] });
  const box = (id: string, children: ForgeNode[]): ForgeNode => ({ id, type: "Box", name: id, props: {}, style: {}, children });
  const page: ForgeNode = { id: "page", type: "Page", name: "Page", props: {}, style: {}, children: [box("left", ["a", "b", "c"].map(leaf)), box("right", ["x"].map(leaf))] };
  const ids = (node: ForgeNode) => node.children.map((c) => c.id);

  // Selected in the order the clicks happened, not the order on the page: the move still keeps the
  // page's order.
  const moved = moveNodes(page, ["c", "a"], "right", 0);
  assert.deepEqual(ids(findNode(moved, "left")!), ["b"]);
  assert.deepEqual(ids(findNode(moved, "right")!), ["a", "c", "x"]);

  // The same parent, a new index: both land together.
  const reordered = moveNodes(page, ["a", "b"], "left", 1);
  assert.deepEqual(ids(findNode(reordered, "left")!), ["c", "a", "b"]);

  // A block cannot be moved inside itself or inside one of the blocks coming with it.
  assert.equal(moveNodes(page, ["left"], "left", 0), page);
  assert.equal(moveNodes(page, ["left", "a"], "a", 0), page);
});

await t("a move with a missing parent keeps every node, and a selection never duplicates ids", () => {
  const leaf = (id: string): ForgeNode => ({ id, type: "Text", name: id, props: { text: id }, style: {}, children: [] });
  const box = (id: string, children: ForgeNode[]): ForgeNode => ({ id, type: "Box", name: id, props: {}, style: {}, children });
  const page: ForgeNode = { id: "page", type: "Page", name: "Page", props: {}, style: {}, children: [box("left", ["a", "b"].map(leaf)), box("right", [leaf("x")])] };
  const count = (n: ForgeNode) => countNodes(n);

  const one = moveNode(page, "a", "nope", 0);
  assert.equal(count(one), count(page));
  assert.ok(findNode(one, "a"));

  const many = moveNodes(page, ["a", "b"], "nope", 0);
  assert.equal(count(many), count(page));
  assert.ok(findNode(many, "a") && findNode(many, "b"));

  // A container and its own descendant selected together: the descendant stays inside, once.
  const both = moveNodes(page, ["left", "a"], "right", 0);
  const seen: string[] = [];
  (function w(n: ForgeNode) { seen.push(n.id); n.children.forEach(w); })(both);
  assert.equal(new Set(seen).size, seen.length);
  assert.equal(count(both), count(page));
  assert.deepEqual(findNode(both, "right")!.children.map((c) => c.id), ["left", "x"]);
  assert.deepEqual(findNode(both, "left")!.children.map((c) => c.id), ["a", "b"]);
});

await t("a cross-project swap carries the whole part and reports what it changes and what is missing", () => {
  const donorPage: ForgeNode = {
    id: "donor-page", type: "Page", name: "Donor", props: {}, style: { background: "#101014", fontFamily: "Inter" },
    children: [
      { id: "hero", type: "Box", name: "Hero", props: { view: "home" }, style: { background: "#101014", color: "#F5F5F5", fontFamily: "Inter", borderRadius: "8px" }, children: [
        { id: "h1", type: "Heading", name: "Title", props: { text: "Welcome" }, style: { color: "#F5F5F5", fontFamily: "Inter", borderRadius: "8px" }, children: [] },
        { id: "btn", type: "Button", name: "Go", props: { text: "Start", go: "pricing" }, style: { background: "#7C5CFF", color: "#FFFFFF" }, children: [] },
        { id: "img", type: "Image", name: "Shot", props: { src: "/brandimg/shot.png" }, style: { borderRadius: "8px" }, children: [] },
        { id: "card", type: "Box", name: "Card", props: {}, style: { background: "#101014" }, children: [
          { id: "deep", type: "Text", name: "Deep", props: { text: "deep" }, style: { color: "#F5F5F5" }, children: [] },
        ] },
      ] },
    ],
  };
  const targetPage: ForgeNode = {
    id: "target-page", type: "Page", name: "Target", props: {}, style: { background: "#FFFFFF", fontFamily: "Georgia" },
    children: [
      { id: "slot", type: "Box", name: "Slot", props: {}, style: { background: "#FFFFFF", color: "#111111", fontFamily: "Georgia" }, children: [] },
    ],
  };
  const hero = findNode(donorPage, "hero")!;
  const { node, report } = planSwap(hero, donorPage, targetPage);

  assert.deepEqual(node.children.map((c) => c.id), ["h1", "btn", "img", "card"]);
  assert.equal(findNode(node, "deep")!.props.text, "deep");
  assert.equal(findNode(node, "btn")!.props.go, "pricing");
  assert.equal(findNode(node, "h1")!.props.text, "Welcome");
  assert.deepEqual(node.children.map((c) => Object.keys(c.style).sort()), hero.children.map((c) => Object.keys(c.style).sort()));
  assert.equal(findNode(node, "img")!.props.src, "/brandimg/shot.png");
  assert.ok(report.carried.assets >= 1);
  assert.equal(node.style.background, "#FFFFFF");
  assert.ok(report.fonts.some((f) => f.from === "Inter" && f.to === "Georgia"));
  assert.ok(report.cannotCarry.some((c) => /asset/i.test(c.what)), "the missing asset is reported");
  assert.ok(report.cannotCarry.some((c) => /screen/i.test(c.what)), "the link to a screen this project lacks is reported");
  assert.ok(report.carried.nodes === 6 && report.carried.props >= 4);
});

await t("API keys are hashed, verify, and reject wrong keys", () => {
  const cred = hashSecret("forge_sk_example");
  assert.ok(!JSON.stringify(cred).includes("forge_sk_example"));
  assert.ok(checkSecret("forge_sk_example", cred));
  assert.ok(!checkSecret("forge_sk_other", cred));
});
await t("a run's events become one message, with text and tool calls in the order they happened", () => {
  const events: RunEvent[] = [
    { type: "run.started", runId: "r1" },
    { type: "assistant.text.delta", delta: "Reading " },
    { type: "assistant.text.delta", delta: "the page." },
    { type: "tool.started", callId: "c1", name: "inspect_page" },
    { type: "tool.arguments", callId: "c1", input: { with_text: true } },
    { type: "tool.result", callId: "c1", result: { outline: "…" } },
    { type: "tool.started", callId: "c2", name: "edit_content" },
    { type: "tool.result", callId: "c2", result: { changed: "text_1" } },
    { type: "assistant.text.delta", delta: "Done." },
    { type: "run.completed" },
  ];
  const parts = toParts(events) as { type: string; text?: string; toolCallId?: string; toolName?: string; result?: unknown; isError?: boolean }[];
  assert.deepEqual(parts.map((p) => p.type), ["text", "tool-call", "tool-call", "text"]);
  assert.equal(parts[0].text, "Reading the page.");
  assert.equal(parts[1].toolCallId, "c1");
  assert.equal(parts[1].toolName, "inspect_page");
  assert.deepEqual(parts[1].result, { outline: "…" });
  assert.equal(parts[3].text, "Done.");
  const message = toThreadMessage(events, "m1");
  assert.deepEqual(message.status, { type: "complete", reason: "stop" });
});

await t("a stopped run reports the writes that landed and the calls still in flight", () => {
  const log = new RunLog("r2", new Set(["edit_content", "insert_component"]));
  log.push({ type: "assistant.text.delta", delta: "Changing the heading." });
  log.push({ type: "tool.started", callId: "w1", name: "inspect_page" });
  log.push({ type: "tool.result", callId: "w1", result: { ok: true } });
  log.push({ type: "tool.started", callId: "w2", name: "edit_content" });
  log.push({ type: "tool.result", callId: "w2", result: { changed: "text_1" } });
  log.push({ type: "tool.started", callId: "w3", name: "insert_component" });
  // Stopped here: the third write never came back.
  log.cancel();
  assert.equal(log.changes, 1, "a read is not a change, and the unfinished write is not one either");
  assert.equal(log.events.filter((e) => e.type === "tool.started").length, 3);
  assert.deepEqual(toThreadMessage(log.events, "m2").status, { type: "incomplete", reason: "cancelled" });
  // A completed run cannot be marked cancelled afterwards, so the stream never says both.
  const done = new RunLog("r3", new Set(["edit_content"]));
  done.complete();
  done.cancel();
  assert.equal(done.events.filter((e) => e.type === "run.cancelled").length, 0);
});

await t("an import classifies its failures and only offers the recovery it is allowed", () => {
  assert.equal(classifyCloneFailure("fatal: Authentication failed for 'https://github.com/x/y'"), "auth");
  assert.equal(classifyCloneFailure("remote: Repository not found. fatal: 403"), "not-shared");
  assert.equal(classifyCloneFailure("fatal: unable to access: Could not resolve host: github.com"), "network");
  assert.equal(classifyCloneFailure("something odd happened"), "unknown");
  assert.equal(looksLikeProject(["package.json", "app/page.tsx"]), true);
  assert.equal(looksLikeProject(["app/page.tsx", "src/index.ts"]), false, "no manifest at the root is not a project");
  assert.equal(packageManagerFor(["pnpm-lock.yaml"]), "pnpm");
  assert.equal(packageManagerFor(["yarn.lock"]), "yarn");
  assert.equal(packageManagerFor(["package-lock.json"]), "npm");
  assert.equal(packageManagerFor(["README.md"]), null);
});

await t("an import never jumps straight from idle to done, and abandoned clones are only the ones we own", () => {
  const idle: ImportState = { phase: "idle" };
  const done: ImportState = { phase: "done", projectId: "p1", name: "Imported" };
  const folded = reduce(idle, done);
  assert.equal(folded.phase, "failed", "idle to done is refused");
  const loading: ImportState = { phase: "loading", source: { kind: "folder", path: "/tmp/x" } };
  assert.equal(reduce(idle, loading).phase, "loading");
  const entries = [
    { id: "a", startedAt: "", source: { kind: "folder", path: "/a" } as const, target: "/tmp/a", owner: "me", phase: "cloning" as const },
    { id: "b", startedAt: "", source: { kind: "folder", path: "/b" } as const, target: "/tmp/b", owner: "me", phase: "done" as const },
    { id: "c", startedAt: "", source: { kind: "folder", path: "/c" } as const, target: "/tmp/c", owner: "someone-else", phase: "cloning" as const },
  ];
  assert.deepEqual(abandonedClones(entries, "me").map((e) => e.id), ["a"]);
});

await t("a framework is named from what the project depends on, not from a file every project has", () => {
  const plain = { deps: new Set(["typescript"]), text: JSON.stringify({ name: "x", dependencies: { typescript: "^5" } }) };
  assert.equal(detectFramework(["package.json", "index.js"], plain).name, null, "a package.json alone does not make a framework");
  const next = { deps: new Set(["next"]), text: JSON.stringify({ dependencies: { next: "16.0.0" } }) };
  const found = detectFramework(["package.json", "next.config.ts"], next);
  assert.equal(found.name, "Next.js");
  assert.equal(typeof found.devCommand, "string", "the dev command is the table's value, not its whole object");
  const oldSvelteKit = { deps: new Set(["@sveltejs/kit"]), text: JSON.stringify({ devDependencies: { "@sveltejs/kit": "1.0.0-next.1" } }) };
  assert.equal(detectFramework(["package.json", "svelte.config.js"], oldSvelteKit).name, "SvelteKit (v0)");
  const modernSvelteKit = { deps: new Set(["@sveltejs/kit"]), text: JSON.stringify({ devDependencies: { "@sveltejs/kit": "^2.0.0" } }) };
  assert.equal(detectFramework(["package.json", "svelte.config.js"], modernSvelteKit).name, "SvelteKit");
  assert.equal(detectFramework(["package.json"], { deps: new Set(), text: "not json" }).name, null);
});

await t("a workspace path cannot climb out, on either separator, and npm is started as its Windows shim", () => {
  const root = "/work/m_abc";
  assert.equal(safeJoin(root, "src/app.ts"), "/work/m_abc/src/app.ts");
  assert.equal(safeJoin(root, "/src/app.ts"), "/work/m_abc/src/app.ts");
  assert.throws(() => safeJoin(root, "../../etc/passwd"), /escapes the workspace/);
  assert.equal(safeJoin("C:\\work\\m_abc", "src\\app.ts", path.win32), "C:\\work\\m_abc\\src\\app.ts");
  assert.throws(() => safeJoin("C:\\work\\m_abc", "..\\..\\Windows\\System32", path.win32), /escapes the workspace/);
  assert.equal(resolveProgram("npm", "win32"), "npm.cmd");
  assert.equal(resolveProgram("npx", "win32"), "npx.cmd");
  assert.equal(resolveProgram("git", "win32"), "git");
  assert.equal(resolveProgram("npm", "linux"), "npm");
});

// A three-screen project and a context that behaves like the editor's commit path: it runs the change
// and bumps the revision only when the change is not an error. The no-op tool bugs are all "ok: true, nothing changed".
const noopFixture = () => {
  const mk = (id: string, view: string, text: string): ForgeNode => ({ id, type: "Heading", name: id, props: { view, text }, style: {}, children: [] });
  const ast: ForgeNode = { id: "root", type: "Page", name: "P", props: { view0: "Home" }, style: {}, children: [mk("h1", "Home", "Welcome home"), mk("a1", "About", "About us text"), mk("c1", "Contact", "Contact text")] };
  const state = { ast, revision: 0, commits: 0 };
  const ctx = {
    projects: [], selection: [], page: "Home",
    get activeProject() { return { id: "p", name: "P", ast: state.ast }; },
    get revision() { return state.revision; },
    commit: (_label: string, change: (a: ForgeNode) => ForgeNode | { error: string }) => {
      const out = change(state.ast);
      if ("error" in out && typeof (out as { error?: unknown }).error === "string") return { ok: false as const, error: (out as { error: string }).error };
      state.ast = out as ForgeNode; state.revision += 1; state.commits += 1;
      return { ok: true as const };
    },
    newProject: () => ({ ok: false as const, error: "n/a" }), select: () => {},
  } as unknown as ToolContext;
  return { ctx, state };
};
await t("get_page_outline and inspect_page return the page that was asked for, and an error for one that does not exist", () => {
  const { ctx } = noopFixture();
  for (const tool of ["get_page_outline", "inspect_page"]) {
    const about = runRead(tool, { page: "About" }, ctx);
    assert.ok(about.ok, tool);
    if (about.ok) {
      const r = about.result as { page: string; outline: string };
      assert.equal(r.page, "About");
      assert.ok(r.outline.includes("About us text") && !r.outline.includes("Welcome home"), `${tool} returned the wrong page`);
    }
    const home = runRead(tool, {}, ctx);
    assert.ok(home.ok && (home.result as { outline: string }).outline.includes("Welcome home"));
    const missing = runRead(tool, { page: "Nowhere" }, ctx);
    assert.equal(missing.ok, false, `${tool} must not succeed for a page that does not exist`);
  }
});
await t("delete_page trims the name on both sides, and errors when nothing matched", () => {
  const { ctx, state } = noopFixture();
  const r = runWrite("delete_page", { name: "About " }, ctx);
  assert.ok(r.ok && (r.result as { blocks: number }).blocks === 1, "About with a trailing space must delete the About block");
  assert.ok(!state.ast.children.some((c) => c.id === "a1"));
  const before = state.revision;
  const none = runWrite("delete_page", { name: "Nowhere" }, ctx);
  assert.equal(none.ok, false);
  assert.equal(state.revision, before, "a failed delete must not bump the revision");
  const padded = { ...state.ast, children: state.ast.children.map((c) => (c.id === "c1" ? { ...c, props: { ...c.props, view: "Contact | Extra" } } : c)) };
  state.ast = padded;
  const r2 = runWrite("delete_page", { name: "Extra" }, ctx);
  assert.ok(r2.ok && (r2.result as { blocks: number }).blocks === 1, "a view written with spaces around the pipe must still match");
});
await t("edit_content with empty props is rejected and leaves no revision or undo step", () => {
  const { ctx, state } = noopFixture();
  const r = runWrite("edit_content", { node_id: "h1", props: {} }, ctx);
  assert.equal(r.ok, false);
  assert.equal(state.revision, 0);
  assert.equal(state.commits, 0);
  const ok = runWrite("edit_content", { node_id: "h1", props: { go: "About" } }, ctx);
  assert.ok(ok.ok);
  assert.equal(state.revision, 1);
});

console.log(`\n${passed} test groups passed`);

// The run's project is a constraint, not advice: the model cannot start a second project mid-run
// and cannot write into one that is not the run's.
await t("a run with a project cannot start a second one or write into another", () => {
  const page = { id: "root", type: "Page", name: "Home", props: {}, style: {}, children: [] };
  const proj = (id: string) => ({ id, name: id, ast: page });
  const ctx = {
    projects: [proj("p_run"), proj("p_other")],
    activeProject: proj("p_other"),
    page: "Home",
    selection: [] as string[],
    revision: 1,
    commit: () => ({ ok: false as const, error: "should not commit" }),
    newProject: () => ({ ok: false as const, error: "should not create" }),
    select: () => undefined,
    runProjectId: "p_run",
  };
  const second = runWrite("create_project", { name: "Another" }, ctx as never);
  assert.equal(second.ok, false);
  assert.match(String(second.error), /p_run/);
  const elsewhere = runWrite("add_section", { preset: "Hero" }, ctx as never);
  assert.equal(elsewhere.ok, false);
  assert.match(String(elsewhere.error), /p_other/);
  const unbound = { ...ctx, runProjectId: undefined, activeProject: proj("p_other"), newProject: () => ({ ok: true as const, id: "p_new", name: "Another" }) };
  const allowed = runWrite("create_project", { name: "Another" }, unbound as never);
  assert.equal(allowed.ok, true);
});


/** A throwaway project whose commit path behaves like the editor's: one tree, replaced on success. */
function canvas() {
  let ast: ForgeNode = { id: "root", type: "Page", name: "Site", props: {}, style: {}, children: [] };
  const ctx = (over: Partial<ToolContext> = {}): ToolContext => ({
    projects: [{ id: "p", name: "p", ast }],
    activeProject: { id: "p", name: "p", ast },
    page: "Home",
    selection: [],
    revision: 1,
    commit: (_label, change) => {
      const next = change(ast);
      if ("error" in next) return { ok: false as const, error: next.error };
      ast = next;
      return { ok: true as const };
    },
    newProject: () => ({ ok: false as const, error: "one project per run" }),
    select: () => undefined,
    ...over,
  });
  return { ctx, ast: () => ast };
}

/**
 * The page plan: the list a run builds from, the deterministic test for a finished page, and the
 * pass that refuses to end on an empty one. These are the rules the four-page run broke.
 */
await t("a plan folds names that differ only by case, and creates one screen for each", () => {
  const h = canvas();
  const made = runWrite("plan_pages", { pages: ["Home", "Features", "Pricing", "pricing", "Contact", "  "] }, h.ctx());
  assert.equal(made.ok, true);
  const result = made.ok ? (made.result as { pages: string[]; created: string[] }) : { pages: [], created: [] };
  assert.deepEqual(result.pages, ["Home", "Features", "Pricing", "Contact"], "the blanks and the case duplicate are dropped");
  assert.deepEqual(screens(h.ast()), ["Home", "Features", "Pricing", "Contact"], "four screens, not five");
});

await t("after a plan, create_page cannot invent a screen or duplicate one in another case", () => {
  const h = canvas();
  runWrite("plan_pages", { pages: ["Home", "Features", "Pricing", "Contact"] }, h.ctx());
  const lower = runWrite("create_page", { name: "pricing" }, h.ctx({ plan: startPlan(["Home", "Features", "Pricing", "Contact"]) }));
  assert.equal(lower.ok, false);
  assert.match(String(!lower.ok && lower.error), /Pricing already exists/);
  const invented = runWrite("create_page", { name: "Careers" }, h.ctx({ plan: startPlan(["Home", "Features", "Pricing", "Contact"]) }));
  assert.equal(invented.ok, false);
  assert.match(String(!invented.ok && invented.error), /planned/);
  assert.deepEqual(screens(h.ast()), ["Home", "Features", "Pricing", "Contact"], "the document is untouched");
});

await t("add_section lands on the page the plan is building, not on the page that happens to be open", () => {
  const h = canvas();
  const plan = startPlan(["Home", "Features", "Pricing", "Contact"]);
  runWrite("plan_pages", { pages: ["Home", "Features", "Pricing", "Contact"] }, h.ctx({ plan }));
  const added = runWrite("add_section", { preset: "Hero" }, h.ctx({ plan, page: "Home" }));
  assert.equal(added.ok, true);
  const view = added.ok ? (added.result as { view?: string }).view : "";
  assert.equal(view, "Home", "the first open page is the target");
  // Fill Home so the target moves on, then the next section must land on Features.
  for (const preset of ["sec-features", "sec-footer"]) runWrite("add_section", { preset }, h.ctx({ plan }));
  const next = runWrite("add_section", { preset: "sec-features" }, h.ctx({ plan: afterStep(plan, h.ast()), page: "Home" }));
  const where = next.ok ? (next.result as { view?: string }).view : "";
  assert.equal(where, "Features", "a finished page stops taking sections");
});

await t("add_section refuses a page name that is not a screen, instead of hiding the section", () => {
  const h = canvas();
  runWrite("plan_pages", { pages: ["Home", "Pricing"] }, h.ctx());
  const bad = runWrite("add_section", { preset: "Hero", view: "Priceing" }, h.ctx());
  assert.equal(bad.ok, false);
  assert.match(String(!bad.ok && bad.error), /no page named Priceing/);
  const cased = runWrite("add_section", { preset: "Hero", view: "pricing" }, h.ctx());
  assert.equal(cased.ok, true);
  assert.equal(cased.ok ? (cased.result as { view?: string }).view : "", "Pricing", "the case is folded onto the real screen");
});

await t("a page is done on its content, not on the model saying so", () => {
  const h = canvas();
  runWrite("plan_pages", { pages: ["Pricing"] }, h.ctx());
  const empty = pageFilled(h.ast(), "Pricing");
  assert.equal(empty.ok, false);
  assert.match(String(empty.reason), /empty/);
  runWrite("add_section", { preset: "Hero", view: "Pricing" }, h.ctx());
  const thin = pageFilled(h.ast(), "Pricing");
  assert.equal(thin.ok, false, "one section with a few blocks is not a page");
  runWrite("add_section", { preset: "sec-features", view: "Pricing" }, h.ctx());
  runWrite("add_section", { preset: "sec-footer", view: "Pricing" }, h.ctx());
  const full = pageFilled(h.ast(), "Pricing");
  assert.equal(full.ok, true, `three sections and ${full.blocks} blocks is a page`);
});

await t("one page cannot eat the budget: a stuck page gives way to the next open one", () => {
  const h = canvas();
  runWrite("plan_pages", { pages: ["Home", "Features"] }, h.ctx());
  let plan = startPlan(["Home", "Features"]);
  for (let i = 0; i < PAGE_STEP_BUDGET; i++) plan = afterStep(plan, h.ast());
  assert.equal(plan.target, "Features", "after its share of calls, the target moves on");
  assert.equal(plan.stepsOnTarget, 0);
});

await t("a pass that ends with open pages runs another pass, then ends as unfinished", () => {
  const h = canvas();
  runWrite("plan_pages", { pages: ["Home", "Pricing", "Contact"] }, h.ctx());
  const plan = startPlan(["Home", "Pricing", "Contact"]);
  const first = passEnd(plan, h.ast());
  assert.equal(first.end, "another-pass");
  assert.match(first.end === "another-pass" ? first.reminder : "", /Pricing/);
  assert.match(first.end === "another-pass" ? first.reminder : "", /Contact/);
  const spent = { ...plan, passes: MAX_EXTRA_PASSES };
  const last = passEnd(spent, h.ast());
  assert.equal(last.end, "unfinished");
  assert.match(last.end === "unfinished" ? last.message : "", /Pricing \(0 sections, 0 blocks\)/);
});

await t("the budget for a pass is a page's own steps, and grows with the pages still open", () => {
  const h = canvas();
  runWrite("plan_pages", { pages: ["Home", "Features", "Pricing", "Contact"] }, h.ctx());
  const plan = startPlan(["Home", "Features", "Pricing", "Contact"]);
  assert.equal(passBudget(plan, h.ast()), PAGE_STEP_BUDGET * 4 + 4);
  assert.ok(passBudget(plan, h.ast()) > 10, "more than the single ceiling the run used to have");
});


await t("a plan made during the first pass gates that same pass, and the next one finishes it", async () => {
  const h = canvas();
  const wire: WireMessage[] = [{ role: "user", text: "build a two page site" }];
  let plan: PlanRun | undefined;
  let passes = 0;
  const result = await runWithPlan({
    plan: () => plan,
    setPlan: (p) => {
      plan = p;
    },
    tree: () => h.ast(),
    screens: () => [],
    wire,
    turn: async (maxSteps?: number) => {
      passes += 1;
      if (passes === 1) {
        assert.equal(maxSteps, undefined, "no plan yet, so the turn keeps its own ceiling");
        runWrite("plan_pages", { pages: ["Home", "Features"] }, h.ctx());
        plan = startPlan(["Home", "Features"]);
        runWrite("add_section", { preset: "sec-hero", view: "Home" }, h.ctx({ plan }));
        return { end: "completed", stepsRun: 1, toolFailures: 0 };
      }
      assert.equal(maxSteps, PAGE_STEP_BUDGET * 2 + 4, "the second pass is budgeted by the pages still open");
      for (const page of ["Home", "Features"]) {
        for (const preset of ["sec-hero", "sec-features"]) runWrite("add_section", { preset, view: page }, h.ctx({ plan }));
      }
      return { end: "completed", stepsRun: 4, toolFailures: 0 };
    },
  });
  assert.equal(result.passes, 1, "one extra pass");
  assert.equal(result.outcome.end, "completed", "and it ends finished, not on the ceiling");
  assert.equal(pageFilled(h.ast(), "Home").ok, true);
  assert.equal(pageFilled(h.ast(), "Features").ok, true);
  assert.ok(wire.some((m) => m.role === "user" && m.text.includes("The run is not finished")), "the extra pass is asked for in words");
});

await t("a stop is a stop: an open page does not start another pass", async () => {
  const h = canvas();
  runWrite("plan_pages", { pages: ["Home", "Pricing"] }, h.ctx());
  const plan = startPlan(["Home", "Pricing"]);
  const result = await runWithPlan({
    plan: () => plan,
    setPlan: () => undefined,
    tree: () => h.ast(),
    screens: () => [],
    wire: [],
    turn: async () => ({ end: "cancelled", stepsRun: 1, toolFailures: 0 }),
  });
  assert.equal(result.passes, 0);
  assert.equal(result.outcome.end, "cancelled");
});


await t("every page section's headings can be read on the surface they sit on", () => {
  // The number, not a hex: 4.5:1 is the WCAG floor for body-sized text, and a heading in a colour
  // its own background swallows fails it however the colour was chosen.
  const sections = PRESETS.filter((p) => p.group === "Page sections");
  assert.ok(sections.length >= 10, "the page sections are the presets a run builds a site from");
  let checked = 0;
  for (const preset of sections) {
    const node = buildPreset(preset.id)!;
    const walk = (n: ForgeNode, ink: string, bg: string) => {
      const own = n.style.color;
      const color = own && own !== "inherit" ? own : ink;
      const surface = surfaceOver(n.style.background ?? n.style.backgroundColor, bg);
      const background = surface ?? bg;
      if (n.type === "Heading") {
        checked += 1;
        const ratio = contrastRatio(firstColor(color) ?? color, background);
        assert.ok(
          ratio >= 4.5,
          `${preset.label}: heading "${String(n.props.text ?? n.name).slice(0, 40)}" is ${color} on ${background}, ${ratio.toFixed(2)}:1`,
        );
      }
      n.children.forEach((c) => walk(c, color, background));
    };
    walk(node, node.style.color ?? "#111114", surfaceOver(node.style.background, PAGE_SURFACE) ?? PAGE_SURFACE);
  }
  assert.ok(checked >= 10, `checked ${checked} headings`);
});

await t("a heading on a white section is dark, and the same heading on a dark one is light", () => {
  const features = buildPreset("sec-features")!;
  // The hero no longer paints a band of its own: it is a page-width band on the page's surface, so
  // the second surface this check needs is the call-to-action panel, which paints the accent.
  const panel = buildPreset("sec-cta")!;
  const heading = (n: ForgeNode): ForgeNode | null => {
    if (n.type === "Heading") return n;
    for (const c of n.children) {
      const found = heading(c);
      if (found) return found;
    }
    return null;
  };
  const onWhite = firstColor(heading(features)!.style.color) ?? "";
  const onDark = firstColor(heading(panel)!.style.color) ?? "";
  assert.ok(contrastRatio(onWhite, PAGE_SURFACE) >= 4.5, `features heading ${onWhite} on white`);
  assert.ok(contrastRatio(onDark, firstColor(panel.style.background) ?? PAGE_SURFACE) >= 4.5, `panel heading ${onDark} on the accent panel`);
  assert.notEqual(onWhite, onDark, "the surface decides the ink, not a constant");
});

await t("a preset dropped onto a dark page is re-inked for that page, not for an assumed white one", () => {
  // buildPreset cannot know the page, so it assumes white. Dropped onto a page that paints its own
  // dark surface, that assumption is dark-on-dark: the same invisible heading, the other way round.
  // This is the check that keeps that from coming back a third time.
  const darkPage: ForgeNode = { id: "root", type: "Page", name: "Dark page", props: {}, style: { background: "#0a0a0d" }, children: [] };
  const whitePage: ForgeNode = { ...darkPage, id: "root2", name: "White page", style: {} };
  const headingColor = (n: ForgeNode): string | null => {
    if (n.type === "Heading") return firstColor(n.style.color) ?? null;
    for (const c of n.children) {
      const found = headingColor(c);
      if (found) return found;
    }
    return null;
  };
  const onDark = headingColor(reink(buildPreset("sec-features")!, pageSurface(darkPage)));
  const onWhite = headingColor(reink(buildPreset("sec-features")!, pageSurface(whitePage)));
  assert.ok(onDark, "the features heading carries a colour");
  assert.ok(onWhite, "the features heading carries a colour");
  const darkRatio = contrastRatio(onDark!, pageSurface(darkPage));
  assert.ok(darkRatio >= 4.5, `features heading ${onDark} on a dark page is ${darkRatio.toFixed(2)}:1`);
  assert.ok(contrastRatio(onWhite!, pageSurface(whitePage)) >= 4.5, `features heading ${onWhite} on a white page`);
  assert.notEqual(onDark, onWhite, "the page decides the ink");
});

await t("the hero inherits the page's surface instead of painting a band of its own", () => {
  // The hero used to paint its own gradient, and every word in it was chosen against that band. It is
  // now a band of the page: if it starts painting a surface again, its words are chosen against one
  // surface and read on another, which is how the ink bug got in twice. So: no surface of its own, and
  // every word in it readable on the surface it is actually painted on, light page or dark page.
  const hero = buildPreset("sec-hero")!;
  const darkPage: ForgeNode = { id: "root", type: "Page", name: "Dark page", props: {}, style: { background: "#0a0a0d" }, children: [] };
  const whitePage: ForgeNode = { ...darkPage, id: "root2", name: "White page", style: {} };
  for (const [page, label] of [[darkPage, "a dark page"], [whitePage, "a white page"]] as const) {
    const pageInk = surfaceOver(page.style.background, PAGE_SURFACE) ?? PAGE_SURFACE;
    const own = surfaceOver(hero.style.background ?? hero.style.backgroundColor, pageInk);
    assert.equal(own, null, `on ${label} the hero paints ${own} of its own instead of inheriting the page`);
    let checked = 0;
    const walk = (n: ForgeNode, inherited: string) => {
      const surface = surfaceOver(n.style.background ?? n.style.backgroundColor, inherited) ?? inherited;
      if (n.type === "Heading" || n.type === "Text") {
        checked += 1;
        const ink = firstColor(n.style.color);
        assert.ok(ink, `${label}: hero text "${String(n.props.text ?? n.name).slice(0, 40)}" has no colour of its own`);
        const ratio = contrastRatio(ink!, surface);
        assert.ok(ratio >= 4.5, `${label}: hero text "${String(n.props.text ?? n.name).slice(0, 40)}" is ${ink} on ${surface}, ${ratio.toFixed(2)}:1`);
      }
      n.children.forEach((c) => walk(c, surface));
    };
    walk(reink(buildPreset("sec-hero")!, pageInk), pageInk);
    assert.ok(checked >= 3, `${label}: the hero carries ${checked} pieces of text`);
  }
});

const CREAM: ForgeTheme = {
  canvas: "#fffcf8", surface: "#ffffff", surfaceAlt: "#f4efe6", border: "#e6ddcf",
  text: "#1f1f1e", muted: "#6b6459", accent: "#1f1f1e", accentText: "#fffcf8",
  font: "Inter, system-ui, sans-serif", radius: "10px",
};
const creamProject = { id: "p-cream", name: "Cream", theme: CREAM, ast: { id: "root", type: "Page", name: "Page", props: {}, style: {}, children: [] } } as unknown as ForgeProject;
const darkProject = { id: "p-dark", name: "Dark", ast: { id: "root", type: "Page", name: "Page", props: {}, style: {}, children: [] } } as unknown as ForgeProject;

const walkStyles = (node: ForgeNode, visit: (n: ForgeNode, key: string, value: string) => void) => {
  for (const [key, value] of Object.entries(node.style)) if (typeof value === "string") visit(node, key, value);
  for (const child of node.children) walkStyles(child, visit);
};

await t("the library is several hundred pieces, several to a kind", () => {
  assert.ok(PIECE_COUNT >= 300, `only ${PIECE_COUNT} pieces`);
  assert.equal(PIECE_KINDS.length, 26);
  const total = ALL_KINDS.reduce((n, kind) => n + kind.variants.length, 0);
  assert.equal(total, PIECE_COUNT);
  assert.equal(allPieces().length, PIECE_COUNT);
  for (const kind of ALL_KINDS) {
    assert.ok(kind.variants.length >= 2, `${kind.name} has ${kind.variants.length}`);
    assert.ok(kind.name.trim().length > 2 && kind.blurb.trim().length > 8, `${kind.id} needs a plain-word name and blurb`);
  }
});

await t("piece ids are unique, and search finds a piece by what it is", () => {
  const ids = allPieces().map((piece) => piece.variant.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(searchKinds("pricing").length, 1);
  assert.ok((ALL_KINDS.find((kind) => kind.id === "pricing")?.variants.length ?? 0) >= 10);
});

await t("every piece is a real sub-tree of a real template", () => {
  const ids = new Set(TEMPLATE_CATALOG.map((template) => template.id));
  for (const piece of allPieces()) {
    assert.ok(ids.has(piece.variant.from), `${piece.variant.id} came from ${piece.variant.from}`);
    assert.ok(piece.variant.trail.trim().length > 0, `${piece.variant.id} has no trail back to its source`);
    assert.equal(countNodes(piece.variant.build()), piece.variant.nodes, `${piece.variant.id} changed size since extraction`);
  }
  const sources = new Set(allPieces().map((piece) => piece.variant.from));
  assert.ok(sources.size >= 60, `pieces come from only ${sources.size} templates`);
});

await t("every piece builds a valid tree that renders to real HTML", () => {
  for (const piece of allPieces()) {
    const node = piece.variant.build();
    assert.deepEqual(validateNode(node), [], `${piece.variant.id} invalid: ${JSON.stringify(validateNode(node))}`);
    const cleaned = sanitizeNode(node);
    assert.equal(countNodes(cleaned), countNodes(node), `${piece.variant.id} lost nodes in sanitise`);
    const html = renderHtml(node, piece.variant.name);
    const body = html.slice(html.indexOf("<body>") + 6, html.lastIndexOf("</body>")).trim();
    assert.ok(body.length > 40, `${piece.variant.id} rendered nothing`);
    assert.ok(!/undefined|NaN|\[object Object\]/.test(body), `${piece.variant.id} rendered a hole`);
    const innerIds: string[] = [];
    const collect = (n: ForgeNode) => { innerIds.push(n.id); n.children.forEach(collect); };
    collect(node);
    assert.equal(new Set(innerIds).size, innerIds.length, `${piece.variant.id} repeats a node id`);
  }
});

await t("a proprietary Rose Avenue face does not request a blocked Google stylesheet", () => {
  const node: ForgeNode = {
    id: "rose-font-page", type: "Page", name: "Rose Font", props: {},
    style: { fontFamily: "Rose Avenue" }, children: [],
  };
  assert.doesNotMatch(renderHtml(node), /fonts\.googleapis\.com\/css2\?family=Rose\+Avenue/);
});

await t("a piece dropped into a cream project leaves no dark token behind", () => {
  const darkTokens = [DEFAULT_THEME.surface, DEFAULT_THEME.surfaceAlt, DEFAULT_THEME.border, DEFAULT_THEME.text, DEFAULT_THEME.muted];
  for (const piece of allPieces()) {
    const adopted = adoptPart(piece.variant.build(), creamProject);
    walkStyles(adopted, (node, key, value) => {
      if (!/^(background|color|borderColor|borderTopColor|borderBottomColor|fill)$/.test(key)) return;
      assert.ok(!darkTokens.includes(value.toLowerCase()), `${piece.variant.id} kept ${value} on ${node.name}.${key}`);
    });
  }
});

await t("adopting a palette keeps each colour's role, not just its brightness", () => {
  const tree: ForgeNode = {
    id: "a", type: "Box", name: "Root", props: {}, style: { background: DEFAULT_THEME.surfaceAlt },
    children: [
      { id: "b", type: "Button", name: "Primary", props: {}, style: { background: DEFAULT_THEME.accent, color: DEFAULT_THEME.accentText }, children: [] },
      { id: "c", type: "Text", name: "Label", props: {}, style: { color: DEFAULT_THEME.muted }, children: [] },
      { id: "d", type: "Box", name: "Divider", props: {}, style: { borderTopWidth: "1px", borderColor: DEFAULT_THEME.border }, children: [] },
    ],
  };
  const summary = { changed: 0, byRole: 0, byBrightness: 0 };
  const adopted = adoptInto(tree, DEFAULT_THEME, CREAM, summary);
  assert.equal(adopted.style.background, CREAM.surfaceAlt, "a raised panel stays a raised panel");
  assert.equal(adopted.children[0].style.background, CREAM.accent, "an accent fill stays an accent fill");
  assert.equal(adopted.children[0].style.color, CREAM.accentText);
  assert.equal(adopted.children[1].style.color, CREAM.muted, "a muted label stays muted");
  assert.equal(adopted.children[2].style.borderColor, CREAM.border);
  assert.equal(summary.byBrightness, 0, "every colour in the tree was a token");
  assert.ok(summary.byRole >= 5);
});

await t("adopting a palette is a no-op on the same palette, and leaves no trace of the old one", () => {
  const piece = allPieces()[0].variant.build();
  assert.equal(adoptPart(piece, darkProject), piece, "the default project gets the piece untouched");
  const cream = adoptPart(piece, creamProject);
  const again = adoptInto(cream, CREAM, CREAM);
  assert.equal(JSON.stringify(again), JSON.stringify(cream), "adopting the same palette twice changes nothing");
  const back = adoptInto(cream, CREAM, DEFAULT_THEME);
  const creamTokens = [CREAM.canvas, CREAM.surface, CREAM.surfaceAlt, CREAM.border, CREAM.muted];
  walkStyles(back, (node, key, value) => {
    if (!/^(background|color|borderColor)$/.test(key)) return;
    assert.ok(!creamTokens.includes(value.toLowerCase()), `${node.name}.${key} kept ${value} from the cream project`);
  });
  assert.equal(countNodes(back), countNodes(piece), "a palette change never adds or drops nodes");
  assert.equal(themeOf(creamProject).accent, CREAM.accent);
});


await t("a project can be cut into parts at runtime, and every part is a real node of it", async () => {
  const root = await buildCatalogTemplate("ref_claude_web_home");
  assert.ok(root);
  const project = { id: "mine", name: "My project", ast: root } as unknown as ForgeProject;
  const ids = new Set<string>();
  const collect = (node: ForgeNode) => { ids.add(node.id); node.children.forEach(collect); };
  collect(root);
  const found = extractProjectParts(project);
  assert.ok(found.length >= 2, `only ${found.length} kinds`);
  let parts = 0;
  for (const entry of found) {
    for (const piece of entry.pieces) {
      parts += 1;
      assert.ok(ids.has(piece.node.id), `${piece.node.name} is not a node of the project`);
      assert.equal(piece.from, "mine");
      assert.ok(piece.trail.length > 0);
    }
  }
  assert.ok(parts >= 4, `only ${parts} parts`);
  assert.ok(found[0].ms >= 0 && found[0].scanned > 100, "the panel needs the cost and the size to show them");
});

await t("a saved part survives a restart, drops into another project, and can be deleted", async () => {
  const memory = new Map<string, string>();
  const store = {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => { memory.set(key, value); },
    removeItem: (key: string) => { memory.delete(key); },
  };
  const root = await buildCatalogTemplate("ref_claude_web_home");
  const project = { id: "mine", name: "My project", ast: root } as unknown as ForgeProject;
  const found = extractProjectParts(project);
  const entry = found.find((item) => item.pieces.length > 0)!;
  const candidate = entry.pieces[0];

  const first = savePart({ rule: entry.rule, candidate, project }, store);
  assert.ok(first.ok, "saving a part writes it");
  const afterRestart = loadSavedParts(store);
  assert.equal(afterRestart.length, 1, "the part is read back from storage, not from memory");
  assert.equal(afterRestart[0].fromName, "My project");
  assert.equal(afterRestart[0].kindId, entry.rule.id);

  const again = savePart({ rule: entry.rule, candidate, project }, store);
  assert.equal(again.ok, false);
  assert.equal(again.reason, "duplicate");

  const node = savedPartNode(afterRestart[0]);
  assert.ok(countNodes(node) >= 2, "a saved part is a whole tree");
  const adopted = adoptPart(node, creamProject);
  assert.ok(adopted.children.length === node.children.length, "a saved part adopts another project's palette");

  assert.equal(deletePart(afterRestart[0].id, store).length, 0);
  assert.equal(loadSavedParts(store).length, 0, "deleting removes it from storage");
});

console.log(`\n${passed} checks passed`);
