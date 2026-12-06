import assert from "node:assert/strict";
import { TEMPLATE_CATALOG } from "../src/lib/ast/templates/catalog";
import { PRESETS, buildPreset, pageSurface, reink } from "../src/lib/ast/library";
import { PAGE_SURFACE, contrastRatio, firstColor, surfaceOver } from "../src/lib/ast/contrast";
import { buildCatalogTemplate } from "../src/lib/ast/templates/loaders";
import { sanitizeNode, validateNode, safeImageSrc } from "../src/lib/ast/validate";
import { generateProjectFiles } from "../src/lib/codegen/react";
import { countNodes, findNode, moveNode, moveNodes, updateNode } from "../src/lib/ast/ops";
import { groupNodes, ungroupNode } from "../src/lib/ast/group";
import { hashSecret, checkSecret } from "../src/lib/server/store";
import { planSwap } from "../src/lib/ast/swap";
import { lookOf, themeFromAst } from "../src/lib/ast/look";
import { retheme } from "../src/lib/ast/theme";
import { normalizeLength } from "../src/lib/editor/length";
import { editSelection } from "../src/lib/editor/mutations";
import { migrationSentence } from "../src/lib/editor/migration";
import { RunLog, toParts, toThreadMessage, type RunEvent } from "../src/lib/agent/dispatcher";
import { abandonedClones, classifyCloneFailure, looksLikeProject, packageManagerFor, reduce, type ImportState } from "../src/lib/import/state";
import type { ForgeNode, ForgeProject } from "../src/lib/ast/types";
import { PIECE_KINDS, PIECE_COUNT, allPieces, searchPieces } from "../src/lib/ast/pieces/index";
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

await t("the library is 300 pieces, several to a kind", () => {
  assert.equal(PIECE_COUNT, 300);
  assert.equal(PIECE_KINDS.length, 30);
  const total = PIECE_KINDS.reduce((n, kind) => n + kind.variants.length, 0);
  assert.equal(total, 300);
  assert.equal(allPieces().length, 300);
  for (const kind of PIECE_KINDS) {
    assert.ok(kind.variants.length >= 4, `${kind.name} has ${kind.variants.length}`);
    assert.ok(kind.name.trim().length > 2 && kind.blurb.trim().length > 8, `${kind.id} needs a plain-word name and blurb`);
  }
});

await t("piece ids are unique, and search finds a piece by what it is", () => {
  const ids = allPieces().map((piece) => piece.variant.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok((searchPieces("pricing")[0]?.variants.length ?? 0) >= 10);
  assert.ok(searchPieces("toast").some((kind) => kind.id === "notifications"));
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

await t("a length typed into the panel is written with its unit, so Size actually sizes the text", () => {
  // "100" reached the document as the font-size "100", which is not a small font: it is an invalid
  // declaration the browser drops, and the heading fell back to the inherited 16px.
  assert.equal(normalizeLength("100"), "100px");
  assert.equal(normalizeLength(" 24 "), "24px");
  assert.equal(normalizeLength("1.5"), "1.5px");
  assert.equal(normalizeLength("-4"), "-4px");
  assert.equal(normalizeLength("50%"), "50%");
  assert.equal(normalizeLength("1.5rem"), "1.5rem");
  assert.equal(normalizeLength("auto"), "auto");
  assert.equal(normalizeLength(""), "");
  // A decimal still being typed keeps its dot, or typing "1.5" would become "15".
  assert.equal(normalizeLength("1."), "1.");
  // A unitless control (line height) gets no unit at all.
  assert.equal(normalizeLength("1.5", ""), "1.5");
  assert.equal(normalizeLength("1.", ""), "1.");
});

await t("two edits to the same block both survive, in either order", () => {
  // The properties panel redraws when the selection changes, not when the document does, so its
  // callbacks are older than the tree they edit. Writing back the tree from the render they were
  // made in kept only the most recent change: type the text, change the fill, and the words came back.
  const page: ForgeNode = { id: "page", type: "Page", name: "Page", props: {}, style: {}, children: [
    { id: "h1", type: "Heading", name: "Heading", props: { text: "PAUL" }, style: { fontSize: "52px" }, children: [] },
  ] };
  const project = { id: "p1", name: "PAUL", ast: page } as never;
  const setText = (text: string) => (proj: { ast: ForgeNode }, id: string) =>
    updateNode(proj.ast, id, (n) => ({ ...n, props: { ...n.props, text } }));
  const setFill = (background: string) => (proj: { ast: ForgeNode }, id: string) =>
    updateNode(proj.ast, id, (n) => ({ ...n, style: { ...n.style, background } }));
  const nodeOf = (projects: { ast: ForgeNode }[]) => findNode(projects[0].ast, "h1")!;

  const textThenFill = editSelection(editSelection([project], "p1", ["h1"], setText("PAUL BAKERY")), "p1", ["h1"], setFill("#123456"));
  assert.equal(nodeOf(textThenFill).props.text, "PAUL BAKERY", "the text written first survived the fill written second");
  assert.equal(nodeOf(textThenFill).style.background, "#123456");
  assert.equal(nodeOf(textThenFill).style.fontSize, "52px", "an edit to one property leaves the others alone");

  const fillThenText = editSelection(editSelection([project], "p1", ["h1"], setFill("#123456")), "p1", ["h1"], setText("PAUL BAKERY"));
  assert.equal(nodeOf(fillThenText).style.background, "#123456", "the fill written first survived the text written second");
  assert.equal(nodeOf(fillThenText).props.text, "PAUL BAKERY");

  // The tree handed in is never mutated: undo holds the same objects.
  assert.equal(nodeOf([project]).props.text, "PAUL");
  assert.equal(nodeOf([project]).style.background, undefined);
  // An edit that matches nothing leaves the project object itself, so React can skip the redraw.
  assert.equal(editSelection([project], "p1", ["nope"], setText("x"))[0], project);
  // A block that is not in the edited project is untouched, and a multi-selection gets one change.
  const many = editSelection([project], "p1", ["h1", "nope"], setFill("#123456"));
  assert.equal(nodeOf(many).style.background, "#123456");
});

await t("the migration sentence names each part with the project it is in, not the one it lands in", () => {
  const report = { cannotCarry: [], tokens: { matched: [], unmatched: [] }, fonts: [], recoloredNodes: 0, carried: { nodes: 1, props: 0, responsiveRules: 0, assets: 0, interactions: 0 } } as never;
  const sentence = migrationSentence(
    { project: "Claude (web, new chat)", from: "PAUL", part: "Navigation", report },
    { project: "PAUL", from: "Claude (web, new chat)", part: "Good evening", report },
    "swap",
  );
  // Navigation lives in PAUL and lands in Claude; Good evening lives in Claude and lands in PAUL.
  assert.ok(sentence.startsWith("Navigation moves from PAUL into Claude (web, new chat)"), sentence);
  assert.ok(sentence.includes("Good evening moves from Claude (web, new chat) into PAUL."), sentence);
  const moved = migrationSentence({ project: "Claude", from: "PAUL", part: "8 blocks", report }, undefined, "move");
  assert.equal(moved, "8 blocks move from PAUL into Claude.");
  const copied = migrationSentence({ project: "Claude", from: "PAUL", part: "Card", report }, undefined, "copy");
  assert.equal(copied, "Card is copied from PAUL into Claude. The original stays where it is.");
  // Without a known origin the sentence still says where the part lands.
  assert.equal(migrationSentence({ project: "Claude", part: "Card", report }, undefined, "move"), "Card moves into Claude.");
});

await t("a piece inserted into a template project takes the page's look, not the studio's dark default", () => {
  // A project started from a template carries no theme, so it reported the studio default - dark -
  // and a card inserted into a cream page arrived #0a0a0d on #26262e, the studio's own colours.
  const cream: ForgeNode = {
    id: "page", type: "Page", name: "Page", props: {},
    style: { background: "#FFFCF8", color: "#1F1F1E", fontFamily: "Poppins, sans-serif" },
    children: [
      { id: "h", type: "Heading", name: "Heading", props: { text: "PAUL" }, style: { color: "#1F1F1E", fontFamily: "Poppins, sans-serif" }, children: [] },
      { id: "b", type: "Button", name: "Order", props: { text: "Order now" }, style: { background: "#B4552D", color: "#FFFFFF" }, children: [] },
    ],
  };
  const project = { id: "p", name: "PAUL", ast: cream } as never;
  const look = lookOf(project);
  assert.equal(look.canvas, "#FFFCF8", "the canvas is the surface the page paints");
  assert.equal(look.text, "#1F1F1E", "the ink is the ink the page uses");
  assert.ok(look.font.startsWith("Poppins"), `the font is the page's own: ${look.font}`);
  assert.equal(look.accent.toUpperCase(), "#B4552D", "the accent is what the page's buttons carry");

  const card: ForgeNode = {
    id: "card", type: "Card", name: "Card", props: {},
    style: { background: "#0a0a0d", borderColor: "#26262e", color: "#8a8a93", fontFamily: "Inter, system-ui, sans-serif", borderRadius: "10px" },
    children: [{ id: "t", type: "Text", name: "Text", props: { text: "Body" }, style: { color: "#8a8a93", fontFamily: "Inter, system-ui, sans-serif" }, children: [] }],
  };
  const out = retheme(card, look);
  assert.notEqual(out.style.background, "#0a0a0d", "the card no longer carries the studio's dark surface");
  assert.notEqual(out.style.borderColor, "#26262e", "nor its dark border");
  assert.ok(contrastRatio(out.style.color!, out.style.background!) >= 4.5, `card text ${out.style.color} on ${out.style.background}`);
  assert.ok(contrastRatio(out.style.color!, "#FFFCF8") >= 4.5, "card text against the page it sits on");
  assert.ok(contrastRatio(out.style.borderColor!, "#FFFCF8") >= 1.2, "the border is still visible on the page");
  assert.ok(out.style.fontFamily!.startsWith("Poppins"), `the card is re-fonted to the page: ${out.style.fontFamily}`);
  assert.ok((out.children[0].style.fontFamily ?? "").startsWith("Poppins"), "and so is its text");

  // A dark page keeps a dark look, and a project whose theme someone set keeps that theme.
  const dark = themeFromAst({ id: "d", type: "Page", name: "Dark", props: {}, style: { background: "#0a0a0d", color: "#f2f2f4" }, children: [] });
  assert.equal(dark.canvas.toUpperCase(), "#0A0A0D");
  assert.ok(contrastRatio(dark.text, dark.canvas) >= 4.5);
  const themed = lookOf({ id: "x", name: "X", ast: cream, theme: { canvas: "#101014", surface: "#101014", surfaceAlt: "#1b1b21", border: "#26262e", text: "#f2f2f4", muted: "#8a8a93", accent: "#f3f3f5", accentText: "#0a0a0c", font: "Inter, system-ui, sans-serif", radius: "10px" } } as never);
  assert.equal(themed.canvas, "#101014", "a theme someone set wins over the derived look");
});

console.log(`\n${passed} checks passed`);
