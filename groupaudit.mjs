/**
 * Audits merge and ungroup against the list, rather than rebuilding them. Every structural claim is
 * read from the saved document (localStorage after a real Ctrl+S), not from the DOM, so a style or
 * prop that changed in the tree cannot hide behind re-serialised CSS.
 *
 *  1. two sibling blocks merge into one group that carries them, without moving them on screen
 *  2. ungroup puts each child back at its exact previous parent, index, order, style and props
 *  3. each direction is one undo step
 *  4. the group survives a save and a reload, children and their responsive hooks included
 *  5. a child inside the group can still be selected on its own
 *
 * Usage: node groupaudit.mjs [prefix]
 */
import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const prefix = process.argv[2] || "grp";
const b = await pptr.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await b.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", String(e).slice(0, 200)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, "http://localhost:3100"))) { console.log("NOEDITOR"); await b.close(); process.exit(1); }
await sl(3000);

const selected = () => p.evaluate(() => [...document.querySelectorAll('[data-selected="true"]')].map((e) => e.getAttribute("data-forge-id")));
const barLabels = () => p.evaluate(() => {
  const bar = document.querySelector('[data-testid="selection-action-bar"]');
  return bar ? [...bar.querySelectorAll("button")].map((x) => x.getAttribute("aria-label")).filter(Boolean) : null;
});
const clickBar = async (label) => {
  const at = await p.evaluate((l) => {
    const el = document.querySelector(`[data-testid="selection-action-bar"] button[aria-label="${l}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }, label);
  if (!at) return false;
  await p.mouse.click(at.x, at.y);
  return true;
};
const center = (id) => p.evaluate((i) => {
  const el = document.querySelector(`[data-forge-id="${i}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + Math.min(16, r.width / 2), y: r.top + Math.min(12, r.height / 2) };
}, id);
const rectOf = (id) => p.evaluate((i) => {
  const el = document.querySelector(`[data-forge-id="${i}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
}, id);
const hooks = () => p.evaluate(() => Object.fromEntries(
  [...document.querySelectorAll("[data-forge-id]")].map((el) => {
    const r = el.getBoundingClientRect();
    return [el.getAttribute("data-forge-id"), {
      type: el.getAttribute("data-forge-type"),
      cols: el.getAttribute("data-forge-cols"),
      grid: el.getAttribute("data-forge-grid"),
      rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) },
      kids: [...el.children].filter((c) => c.matches?.("[data-forge-id]")).map((c) => c.getAttribute("data-forge-id")),
    }];
  }),
));
const undo = async () => { await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur()); await p.keyboard.down("Control"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Control"); await sl(800); };
const redo = async () => { await p.keyboard.down("Control"); await p.keyboard.down("Shift"); await p.keyboard.press("KeyZ"); await p.keyboard.up("Shift"); await p.keyboard.up("Control"); await sl(800); };

/** Save for real, then read the document back and pull out the nodes we care about with their place. */
const astSnap = async (ids) => {
  await p.evaluate(() => document.activeElement instanceof HTMLElement && document.activeElement.blur());
  await p.keyboard.down("Control"); await p.keyboard.press("KeyS"); await p.keyboard.up("Control");
  await sl(1000);
  return p.evaluate((want) => {
    const key = Object.keys(localStorage).find((k) => /\.projects\.v1$/.test(k));
    if (!key) return { error: "no store" };
    const projects = JSON.parse(localStorage.getItem(key) || "[]");
    const find = (node, id) => {
      if (node.id === id) return node;
      for (const c of node.children || []) { const hit = find(c, id); if (hit) return hit; }
      return null;
    };
    for (const proj of projects) {
      const out = {};
      const walk = (node, parent, index) => {
        if (want.includes(node.id)) out[node.id] = { parent: parent ? parent.id : null, index, node };
        (node.children || []).forEach((c, i) => walk(c, node, i));
      };
      walk(proj.ast, null, 0);
      if (!Object.keys(out).length) continue;
      const parentChildren = {};
      for (const rec of Object.values(out)) {
        const pn = rec.parent ? find(proj.ast, rec.parent) : proj.ast;
        parentChildren[rec.parent] = pn ? (pn.children || []).map((c) => c.id) : [];
      }
      return { project: proj.name, projectId: proj.id, nodes: out, parentChildren };
    }
    return { error: "not in saved document" };
  }, ids);
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const report = {};

// A pair of sibling leaves, preferring a parent that carries a responsive hook so the hook is under test.
const mode = process.env.PAIR || "spread";
const pair = await p.evaluate((mode) => {
  const all = [...document.querySelectorAll("[data-forge-id]")];
  const kidsOf = (el) => [...el.children].filter((c) => c.matches?.("[data-forge-id]"));
  const want = (gap) => (mode === "adjacent" ? gap === 1 : gap > 1);
  let best = null;
  for (const el of all) {
    const kids = kidsOf(el).filter((c) => !kidsOf(c).length && c.getBoundingClientRect().width > 40 && c.getBoundingClientRect().top > 90);
    if (kids.length < 2) continue;
    const allKids = kidsOf(el);
    const gap = allKids.indexOf(kids[1]) - allKids.indexOf(kids[0]);
    if (!want(gap)) continue;
    const score = (el.hasAttribute("data-forge-cols") ? 100000 : 0) + Math.min(kids[0].getBoundingClientRect().width, kids[1].getBoundingClientRect().width);
    if (!best || score > best.score) best = {
      score,
      gap,
      parent: el.getAttribute("data-forge-id"),
      parentType: el.getAttribute("data-forge-type"),
      parentCols: el.getAttribute("data-forge-cols"),
      a: kids[0].getAttribute("data-forge-id"),
      b: kids[1].getAttribute("data-forge-id"),
      siblingsBetween: allKids.slice(allKids.indexOf(kids[0]) + 1, allKids.indexOf(kids[1])).map((c) => c.getAttribute("data-forge-id")),
    };
  }
  return best;
}, mode);
if (!pair) { console.log("NO PAIR"); await b.close(); process.exit(1); }
report.pair = pair;

const before = await astSnap([pair.a, pair.b]);
report.before = before.nodes;
const hooksBefore = await hooks();
report.hooksBefore = { parent: hooksBefore[pair.parent], a: hooksBefore[pair.a], b: hooksBefore[pair.b] };

const ca = await center(pair.a), cb = await center(pair.b);
await p.mouse.click(ca.x, ca.y); await sl(350);
report.selectedOne = await selected();
await p.keyboard.down("Shift"); await p.mouse.click(cb.x, cb.y); await p.keyboard.up("Shift"); await sl(600);
report.selectedBoth = await selected();
report.barBeforeGroup = await barLabels();
await p.screenshot({ path: `/downloads/${prefix}-1-before.png` });

// 1. Merge.
const ra = await rectOf(pair.a), rb = await rectOf(pair.b);
report.unionBefore = { x: Math.min(ra.x, rb.x), y: Math.min(ra.y, rb.y), right: Math.max(ra.x + ra.w, rb.x + rb.w), bottom: Math.max(ra.y + ra.h, rb.y + rb.h) };
report.groupClicked = await clickBar("Group");
await sl(900);
const domAfterGroup = await hooks();
const known = new Set(Object.keys(hooksBefore));
const groupEl = Object.entries(domAfterGroup).find(([id]) => !known.has(id));
const groupId = groupEl ? groupEl[0] : null;
report.groupId = groupId;
const grouped = groupId ? await astSnap([pair.a, pair.b, groupId]) : null;
report.afterGroup = grouped && grouped.nodes;
report.groupRect = groupId ? domAfterGroup[groupId].rect : null;
report.visualJumpPx = report.groupRect ? {
  left: report.groupRect.x - report.unionBefore.x, top: report.groupRect.y - report.unionBefore.y,
  right: report.groupRect.x + report.groupRect.w - report.unionBefore.right, bottom: report.groupRect.y + report.groupRect.h - report.unionBefore.bottom,
} : null;
report.selectionAfterGroup = await selected();
report.barAfterGroup = await barLabels();
report.hooksAfterGroup = groupId ? { group: domAfterGroup[groupId], parent: domAfterGroup[pair.parent] } : null;
report.toastAfterGroup = await p.evaluate(() => document.body.innerText.match(/Grouped[^\n]*|Select at least[^\n]*|Group blocks[^\n]*/g));
await p.screenshot({ path: `/downloads/${prefix}-2-grouped.png` });

// 2. One undo takes the merge back, exactly.
await undo();
const afterUndoMerge = await astSnap([pair.a, pair.b]);
report.undoMerge = { nodes: afterUndoMerge.nodes, groupGone: groupId ? !afterUndoMerge.nodes?.[groupId] : null };
report.undoMergeRestoresExactly = same(afterUndoMerge.nodes, before.nodes);
await p.screenshot({ path: `/downloads/${prefix}-3-undo-merge.png` });

// 3. Redo brings it back.
await redo();
const afterRedo = groupId ? await astSnap([pair.a, pair.b, groupId]) : null;
report.redoMerge = { groupBack: Boolean(afterRedo && afterRedo.nodes[groupId]), matchesGrouped: afterRedo && grouped ? same(afterRedo.nodes, grouped.nodes) : null };

// Select the group from the layer tree, the way a person would.
const groupRowAt = await p.evaluate(() => {
  const rows = [...document.querySelectorAll('[role="treeitem"]')];
  const row = rows.find((r) => (r.textContent || "").trim().replace(/\s+/g, " ").startsWith("Group"));
  if (!row) return null;
  const r = row.getBoundingClientRect();
  return { x: r.left + Math.min(40, r.width / 2), y: r.top + r.height / 2 };
});
if (groupRowAt) { await p.mouse.click(groupRowAt.x, groupRowAt.y); await sl(600); }
report.selectedGroupFromLayers = await selected();
report.barOnGroup = await barLabels();

// 4. Ungroup.
report.ungroupClicked = await clickBar("Ungroup");
await sl(900);
const afterUngroup = await astSnap([pair.a, pair.b]);
report.afterUngroup = afterUngroup.nodes;
report.ungroupRestoresExactly = same(afterUngroup.nodes, before.nodes);
report.groupGoneAfterUngroup = groupId ? !afterUngroup.nodes?.[groupId] : null;
report.selectionAfterUngroup = await selected();
await p.screenshot({ path: `/downloads/${prefix}-4-ungrouped.png` });

// 5. One undo puts the group back.
await undo();
const afterUndoUngroup = groupId ? await astSnap([pair.a, pair.b, groupId]) : null;
report.undoUngroup = {
  groupBack: Boolean(afterUndoUngroup && afterUndoUngroup.nodes[groupId]),
  matchesGrouped: afterUndoUngroup && grouped ? same(afterUndoUngroup.nodes, grouped.nodes) : null,
};
await p.screenshot({ path: `/downloads/${prefix}-5-undo-ungroup.png` });

// 6. A child inside the group is still selectable on its own.
const childAt = await center(pair.a);
await p.mouse.click(childAt.x, childAt.y); await sl(700);
report.childSelectable = { selected: await selected(), bar: await barLabels() };

// 7. Save, reload, look again.
const saveAt = await p.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((x) => /save changes/i.test(x.textContent || ""));
  if (!btn) return null;
  const r = btn.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
});
if (saveAt) await p.mouse.click(saveAt.x, saveAt.y);
await sl(2500);
const savedState = groupId ? await astSnap([pair.a, pair.b, groupId]) : null;
await p.reload({ waitUntil: "domcontentloaded" });
await sl(5000);
const afterReload = groupId ? await astSnap([pair.a, pair.b, groupId]) : null;
const hooksAfterReload = await hooks();
report.reload = {
  groupSurvived: Boolean(afterReload && afterReload.nodes[groupId]),
  childrenMatchGrouped: afterReload && grouped ? same({ a: afterReload.nodes[pair.a], b: afterReload.nodes[pair.b] }, { a: grouped.nodes[pair.a], b: grouped.nodes[pair.b] }) : null,
  wholeSubtreeMatches: afterReload && savedState ? same(afterReload.nodes, savedState.nodes) : null,
  savedNodes: savedState ? savedState.nodes : null,
  reloadedNodes: afterReload ? afterReload.nodes : null,
  hooks: groupId ? { group: hooksAfterReload[groupId], parent: hooksAfterReload[pair.parent], a: hooksAfterReload[pair.a] } : null,
};
await p.screenshot({ path: `/downloads/${prefix}-6-reloaded.png` });

console.log(JSON.stringify(report, null, 1));
await b.close();
