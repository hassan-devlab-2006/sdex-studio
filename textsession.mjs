/**
 * Proves the in-canvas text editor end to end, on the real app:
 *
 *  - one editor for the block being written in, and no second one anywhere on the page
 *  - Enter and double-click both open it; a single click only selects
 *  - clicking another block while writing commits and selects the new block, with no dialog
 *  - Escape closes it and leaves the block selected
 *  - the panel turns into type controls with no second copy of the text
 *  - the whole session is one undo step: one Ctrl+Z takes back every character typed
 *
 * Usage: node textsession.mjs [prefix]
 */
import pptr from 'puppeteer-core';
import { openEditor } from './open_editor.mjs';

const sl = (ms) => new Promise((r) => setTimeout(r, ms));
const prefix = process.argv[2] || 'textsession';
const b = await pptr.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
p.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300)));
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
if (!(await openEditor(p, 'http://localhost:3100'))) { console.log('NOEDITOR'); await b.close(); process.exit(1); }
await sl(3000);

const TEXT_BLOCK = () => p.evaluate(() => {
  const el = [...document.querySelectorAll('[data-forge-id]')].find(
    (e) => e.getAttribute('data-forge-type') === 'Text' && (e.innerText || '').trim().startsWith('Claude'),
  );
  return el ? { id: el.getAttribute('data-forge-id') } : null;
});

const state = (id) => p.evaluate((nodeId) => {
  const el = document.querySelector(`[data-forge-id="${nodeId}"]`);
  const sel = document.querySelector('[data-selected="true"]');
  return {
    blockText: el ? (el.innerText || '').trim() : null,
    blockTag: el ? el.tagName : null,
    blockEditing: el ? el.getAttribute('data-editing') : null,
    blockDraggable: el ? el.getAttribute('draggable') : null,
    editors: document.querySelectorAll('.ProseMirror').length,
    sessionHosts: document.querySelectorAll('[data-forge-text-session]').length,
    selected: sel ? (sel.innerText || '').trim().slice(0, 30) : null,
    selectedId: sel ? sel.getAttribute('data-forge-id') : null,
    focusedIsEditor: !!document.activeElement?.classList?.contains('forge-text-session'),
  };
}, id);

/** A point inside the block where the block is the topmost thing. The floating action bar covers a
 *  selected block's corner, so a fixed offset is not reliable. */
async function pointInBlock(id) {
  return p.evaluate((nodeId) => {
    const el = document.querySelector(`[data-forge-id="${nodeId}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    for (let fy = 0.15; fy <= 0.9; fy += 0.12) {
      for (let fx = 0.1; fx <= 0.95; fx += 0.06) {
        const x = r.left + r.width * fx;
        const y = r.top + r.height * fy;
        const hit = document.elementFromPoint(x, y);
        if (hit && (hit === el || el.contains(hit))) return { x, y, w: Math.round(r.width), h: Math.round(r.height) };
      }
    }
    return null;
  }, id);
}

const report = {};
const block = await TEXT_BLOCK();
if (!block) { console.log('NO BLOCK'); await b.close(); process.exit(1); }
report.block = block;

// 1. A single click only selects: no editor, nothing enters edit mode.
const first = await pointInBlock(block.id);
await p.mouse.click(first.x, first.y);
await sl(500);
report.afterSingleClick = await state(block.id);
await p.screenshot({ path: `/downloads/${prefix}-before.png`, clip: { x: 0, y: 0, width: 1920, height: 1080 } });

// 2. Enter opens one editor, on this block only.
await p.keyboard.press('Enter');
await sl(700);
report.afterEnter = {
  ...(await state(block.id)),
  panelTextInput: await p.evaluate(() => {
    const panel = document.querySelector('aside[aria-label="Properties"]');
    return panel ? [...panel.querySelectorAll('input')].some((i) => (i.value || '') === 'Claude') : 'no panel';
  }),
  panelSections: await p.evaluate(() => {
    const panel = document.querySelector('aside[aria-label="Properties"]');
    return panel ? [...panel.querySelectorAll('section > button span')].map((s) => s.textContent).filter(Boolean) : [];
  }),
};

// 3. Write a whole session.
const typing = ' and a whole session of writing';
await p.keyboard.type(typing, { delay: 12 });
await sl(400);
report.whileTyping = await state(block.id);
await p.screenshot({ path: `/downloads/${prefix}-during.png`, clip: { x: 0, y: 0, width: 1920, height: 1080 } });

// 4. Escape closes it and leaves the block selected.
await p.keyboard.press('Escape');
await sl(700);
report.afterEscape = await state(block.id);
await p.screenshot({ path: `/downloads/${prefix}-after.png`, clip: { x: 0, y: 0, width: 1920, height: 1080 } });

// 5. One undo returns the whole session, not one character.
await p.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : null));
await p.keyboard.down('Control');
await p.keyboard.press('KeyZ');
await p.keyboard.up('Control');
await sl(800);
report.afterOneUndo = { ...(await state(block.id)), typedChars: typing.length };
await p.screenshot({ path: `/downloads/${prefix}-undo.png`, clip: { x: 0, y: 0, width: 1920, height: 1080 } });

// 6. Double-click opens it too, on a block big enough that the floating action bar is not in the way.
const big = await p.evaluate(() => {
  const el = [...document.querySelectorAll('[data-forge-id]')].find((e) => {
    const t = e.getAttribute('data-forge-type');
    const r = e.getBoundingClientRect();
    return (t === "Heading" || t === "Text") && r.width > 140 && r.height > 20 && (e.innerText || "").trim().length > 3;
  });
  return el ? { id: el.getAttribute('data-forge-id'), text: (el.innerText || "").trim().slice(0, 30), type: el.getAttribute('data-forge-type') } : null;
});
if (big) {
  const firstPt = await pointInBlock(big.id);
  if (firstPt) await p.mouse.click(firstPt.x, firstPt.y);
  await sl(400);
  const pt = await pointInBlock(big.id);
  if (pt) {
    // A real double click: two full presses at the same point, the second marked as the second click.
    await p.mouse.move(pt.x, pt.y);
    await p.mouse.down({ clickCount: 1 });
    await p.mouse.up({ clickCount: 1 });
    await sl(60);
    await p.mouse.down({ clickCount: 2 });
    await p.mouse.up({ clickCount: 2 });
    await sl(900);
    report.afterDoubleClick = { ...(await state(big.id)), block: big, point: pt };
    await p.screenshot({ path: `/downloads/${prefix}-dblclick.png`, clip: { x: 0, y: 0, width: 1920, height: 1080 } });

    // 7. Clicking another block while writing commits and selects it, with no dialog.
    if ((await state(big.id)).editors > 0) {
      await p.keyboard.type(' edited', { delay: 10 });
      await sl(300);
      await p.screenshot({ path: `/downloads/${prefix}-session.png`, clip: { x: 0, y: 0, width: 1920, height: 1080 } });
      const target = await p.evaluate((nodeId) => {
        const el = [...document.querySelectorAll('[data-forge-id]')].find((e) => {
          if (e.id === nodeId || e.closest(`[data-forge-id="${nodeId}"]`)) return false;
          const r = e.getBoundingClientRect();
          return r.width > 60 && r.height > 14;
        });
        return el ? { id: el.getAttribute('data-forge-id'), text: (el.innerText || "").trim().slice(0, 24) } : null;
      }, big.id);
      const tpt = target ? await pointInBlock(target.id) : null;
      if (target && tpt) {
        await p.mouse.click(tpt.x, tpt.y);
        await sl(900);
        report.afterClickAway = {
          ...(await state(big.id)),
          clicked: target.text,
          openDialogs: await p.evaluate(() => document.querySelectorAll('[role="dialog"][data-state="open"]').length),
        };
        await p.screenshot({ path: `/downloads/${prefix}-clickaway.png`, clip: { x: 0, y: 0, width: 1920, height: 1080 } });
      }
    }
  } else {
    report.afterDoubleClick = { coveredByActionBar: true, block: big };
  }
} else {
  report.afterDoubleClick = { noBigBlock: true };
}

console.log(JSON.stringify(report, null, 1));
await b.close();
