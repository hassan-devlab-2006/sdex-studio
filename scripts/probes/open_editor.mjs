import fs from 'node:fs';
const sl = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Open a real editable project, not the HomeScreen's template thumbnails.
 * The old probe clicked "Download templates", which deliberately leaves HomeScreen
 * visible and downloads a ZIP. Those thumbnails also contain preview canvases, so
 * treating them as the editor produced false drag/performance results.
 */
export async function openEditor(p, BASE) {
  const trail = [];
  const logs = [];
  p.on('console', (m) => {
    if (m.type() === 'error') logs.push(`console: ${String(m.text()).slice(0, 200)}`);
  });
  p.on('pageerror', (e) => logs.push(`pageerror: ${String(e?.message ?? e).slice(0, 200)}`));

  const visible = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].some((el) => {
    const style = window.getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return Boolean(el.getClientRects().length && style.display !== 'none' && style.visibility !== 'hidden' && r.width > 0 && r.height > 0);
  }), sel);

  const fail = async (step) => {
    const info = await p.evaluate(() => ({
      url: location.href,
      title: document.title,
      home: Boolean(document.querySelector('[data-testid="home"]')),
      buttons: [...document.querySelectorAll('button')].map((b) => (b.innerText || '').trim()).filter(Boolean).slice(0, 50),
      projects: document.querySelectorAll('[data-testid="proj-card"]').length,
      canvases: document.querySelectorAll('[data-testid="canvas-project"]').length,
      previews: document.querySelectorAll('[data-preview-body]').length,
      body: (document.body.innerText || '').replace(/\s+/g, ' ').slice(0, 500),
    })).catch(() => null);
    fs.writeFileSync('open-editor-failure.json', JSON.stringify({ base: BASE, step, trail, logs, page: info }, null, 1));
    await p.screenshot({ path: 'open-editor-failure.png' }).catch(() => {});
    console.log(`NO EDITOR at step "${step}"`);
    console.log(JSON.stringify({ info, trail, logs: logs.slice(-10) }, null, 1));
    return false;
  };

  try {
    await p.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  } catch (error) {
    trail.push(`load: ${String(error.message).slice(0, 120)}`);
    return fail('load');
  }
  trail.push('load: ok');

  // A clean browser profile starts with the short local-name entry dialog.
  const entryField = await p.waitForSelector('[data-testid="entry-name"]', { timeout: 12000 }).catch(() => null);
  if (entryField) {
    await entryField.click();
    await p.keyboard.type('QA');
    await p.click('[data-testid="entry-start"]');
    trail.push('entry: completed');
    await sl(900);
  }

  // First-run welcome notice must be dismissed before the home screen can be used.
  const welcome = await p.evaluate(() => {
    const dialogs = [...document.querySelectorAll('[role="dialog"]')];
    const dialog = dialogs.find((d) => /welcome to sdex studio/i.test(d.innerText || ''));
    if (!dialog) return 'none';
    const button = [...dialog.querySelectorAll('button')].find((b) => /^start building/i.test((b.innerText || '').trim()));
    if (!button) return 'blocked';
    button.click();
    return 'dismissed';
  });
  if (welcome !== 'none') {
    trail.push('welcome: ' + welcome);
    await sl(700);
  }

  // Wait for the application to finish restoring its local workspace.
  for (let i = 0; i < 30; i++) {
    if (await visible('[data-testid="canvas-project"]')) break;
    if (await visible('[data-testid="home"]')) break;
    await sl(300);
  }

  if (await visible('[data-testid="home"]')) {
    // The template-download tab is not a project editor. Go back to Projects first.
    const projectTab = await p.$('[data-testid="home-tab-project"]');
    if (projectTab) {
      await projectTab.click();
      trail.push('home: opened Projects');
      await sl(500);
    }

    // Existing project: open it. Empty workspace: start a real project from a template.
    const projectCard = await p.$('[data-testid="proj-card"]');
    if (projectCard) {
      await projectCard.click();
      trail.push('project: opened existing project');
    } else {
      const template = await p.$('[data-testid="template-card"]');
      if (template) {
        await template.click();
        trail.push('project: started from a real template');
      } else {
        const blank = await p.$('[data-testid="empty-blank"]') ?? await p.$('[data-testid="grid-new-project"]');
        if (blank) {
          await blank.click();
          trail.push('project: created blank project');
        } else {
          return fail('no project, template, or blank-project action');
        }
      }
    }
  }

  // A project is open only when HomeScreen is gone and Canvas has mounted.
  for (let i = 0; i < 40; i++) {
    const home = await visible('[data-testid="home"]');
    const canvas = await visible('[data-testid="canvas-project"]');
    const frame = await visible('[data-preview-body]');
    if (!home && canvas && frame) {
      trail.push('editable canvas: visible');
      break;
    }
    await sl(300);
  }

  if (await visible('[data-testid="home"]') || !(await visible('[data-testid="canvas-project"]')) || !(await visible('[data-preview-body]'))) {
    return fail('editable canvas never appeared');
  }

  // Dismiss the non-blocking first-run hint so tests interact with real canvas blocks.
  const tour = await p.$('[data-testid="ghost-hand-tour-skip"]');
  if (tour && await visible('[data-testid="ghost-hand-tour-skip"]')) {
    await tour.click();
    trail.push('drag tour: dismissed');
  }
  await sl(350);
  console.log(`EDITOR READY ${JSON.stringify({ url: await p.evaluate(() => location.href), canvases: await p.$$eval('[data-testid="canvas-project"]', es => es.length), previews: await p.$$eval('[data-preview-body]', es => es.length), trail })}`);
  return true;
}
