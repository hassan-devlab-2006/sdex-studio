import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import puppeteer, { type Page } from 'puppeteer-core';
import { buildCatalogTemplate } from '../src/lib/ast/templates/loaders';
import { getExportFiles } from '../src/lib/codegen/export-cache';
import { deleteSession } from '../src/lib/server/sessions';
import type { ForgeNode, ForgeProject } from '../src/lib/ast/types';

const base = process.env.BASE ?? 'http://127.0.0.1:3100';
const dir = process.env.SCREENSHOT_DIR;
if (dir) await mkdir(dir, {recursive:true});
const browser = await puppeteer.launch({executablePath: process.env.CHROME_BIN ?? '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
async function api(page:Page, path:string, options:RequestInit = {}) {
  return page.evaluate(async ({path, options}) => {
    const token = document.cookie.match(/(?:^|;\s*)forge_token=([^;]+)/)?.[1] ?? '';
    const r = await fetch(path, {...options,cache:'no-store',headers:{...(options.headers ?? {}),'x-forge-token':token}});
    return {ok:r.ok,status:r.status,body:await r.json()};
  }, {path,options});
}
function find(node:ForgeNode, predicate:(node:ForgeNode)=>boolean):ForgeNode|undefined {
  if (predicate(node)) return node;
  for (const child of node.children) { const found = find(child,predicate); if (found) return found; }
}
async function editorReplace(page:Page, source:string) {
  await page.waitForSelector('.cm-content');
  await page.click('.cm-content');
  await page.keyboard.down('Control'); await page.keyboard.press('A'); await page.keyboard.up('Control');
  const cdp = await page.createCDPSession(); await cdp.send('Input.insertText',{text:source}); await cdp.detach();
}
async function sourceFile(page:Page,path:string) {
  await page.click(`[data-testid="code-file"][data-file-path="${path}"]`);
  await page.waitForFunction((target)=>document.querySelector('[data-testid="code-current-path"]')?.textContent?.trim()===target,{},path);
}
async function run(brand:'stripe'|'github', originalTitle:string) {
  const token=`brand_${brand}_${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
  const browserSession=`e2e_${token}`, serverSession=`c_e2e_${token}`, id=`project_${token}`;
  const ast=await buildCatalogTemplate(`brand_${brand}`); assert.ok(ast);
  const title=find(ast,n=>n.props.text===originalTitle); assert.ok(title);
  const labels=brand==='stripe'?['Start now','Pricing']:['Sign up for GitHub','See plans and pricing'];
  const actions=find(ast,n=>labels.every(label=>n.children.some(c=>c.props.text===label))); assert.ok(actions,'hero action siblings');
  const first=actions.children.find(n=>n.props.text===labels[0])!;
  const second=actions.children.find(n=>n.props.text===labels[1])!;
  const project:ForgeProject={id,name:`${brand.toUpperCase()} sync test`,ast,codeFiles:{'.env.local':'E2E_FAKE_VALUE=preserve_me\n','notes/user.txt':'User content retained\n'},codeFileIssues:{'assets/uneditable.bin':'binary','data/invalid.txt':'invalid-utf8'}};
  const generated=getExportFiles(project); const home=generated.find(f=>f.path==='app/page.tsx'); assert.ok(home);
  assert.equal(home.content.split(originalTitle).length-1,1,'one unique title in generated route');
  const codeTitle=`${brand.toUpperCase()} changed from Code`;
  const designTitle=`${brand.toUpperCase()} changed in Design`;
  const edited=home.content.replace(originalTitle,codeTitle);
  const page=await browser.newPage(); await page.setViewport({width:1600,height:1000});
  const errors:string[]=[]; page.on('pageerror',e=>errors.push(String(e)));
  try {
    await page.goto(`${base}/api/v1/health?token=1`,{waitUntil:'networkidle2'});
    await page.evaluate(({b,s})=>{localStorage.setItem('forge.session',b);localStorage.setItem(`forge.${b}.projects.v1.session`,s);localStorage.setItem(`forge.${b}.notice.v2`,'e2e');},{b:browserSession,s:serverSession});
    const initial=await api(page,`/api/v1/sync?session=${encodeURIComponent(serverSession)}`); assert.ok(initial.ok && initial.body.none);
    const seed=await api(page,'/api/v1/sync',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({session:serverSession,projects:[project],ui:{activeProjectId:id,openIds:[id],home:false},rev:null})}); assert.ok(seed.ok,`seed ${seed.status}`);
    await page.goto(base,{waitUntil:'networkidle2',timeout:60000});
    if(await page.$('[data-testid="entry-name"]')){await page.type('[data-testid="entry-name"]','E2E');await page.click('[data-testid="entry-start"]');await page.waitForSelector('[data-testid="entry"]',{hidden:true});}
    await page.evaluate(()=>{const dialog=[...document.querySelectorAll('[role="dialog"]')].find(n=>[...n.querySelectorAll('button')].some(b=>b.textContent?.trim()==='Start building')); [...(dialog?.querySelectorAll('button')??[])].find(b=>b.textContent?.trim()==='Start building')?.click();});
    await page.waitForSelector('[data-testid="code-btn"]',{timeout:30000}); await page.waitForSelector(`.forge-canvas-root [data-forge-id="${title.id}"]`,{timeout:30000});
    if(dir) await page.screenshot({path:`${dir}/${brand}-01-design-code-button.png`});
    await page.click('[data-testid="code-btn"]'); await page.waitForSelector('[data-testid="project-code-panel"]'); await sourceFile(page,'app/page.tsx');
    const tree=await page.$$eval('[data-testid="code-file"]',nodes=>nodes.map(n=>n.getAttribute('data-file-path')));
    for(const f of generated) assert.ok(tree.includes(f.path),`missing ${f.path}`);
    assert.ok(tree.includes('.env.local') && tree.includes('notes/user.txt'));
    const issues=await page.$$eval('[data-testid="code-file-issue"]',nodes=>nodes.map(n=>n.getAttribute('data-file-path')));
    assert.ok(issues.includes('assets/uneditable.bin') && issues.includes('data/invalid.txt'));
    await sourceFile(page,'.env.local'); await page.waitForFunction(()=>document.querySelector('.cm-content')?.textContent?.includes('E2E_FAKE_VALUE=preserve_me'));
    await sourceFile(page,'app/page.tsx'); if(dir) await page.screenshot({path:`${dir}/${brand}-02-code-tree.png`});
    await editorReplace(page,edited);
    await page.waitForFunction(()=>/updated in Design/.test(document.querySelector('[data-testid="code-sync-status"]')?.textContent ?? ''),{timeout:30000});
    if(dir) await page.screenshot({path:`${dir}/${brand}-03-code-synced.png`});
    await page.click('[data-testid="code-switch-design"]');
    const selector=`.forge-canvas-root [data-forge-id="${title.id}"]`;
    await page.waitForFunction((sel,text)=>document.querySelector(sel)?.textContent===text,{timeout:20000},selector,codeTitle);
    if(dir) await page.screenshot({path:`${dir}/${brand}-04-code-result-design.png`});
    const target=await page.$(selector); assert.ok(target); await target.click();
    await page.waitForFunction(text=>[...document.querySelectorAll<HTMLInputElement>('input[aria-label="Text"]')].some(e=>e.value===text),{},codeTitle);
    const fields=await page.$$('input[aria-label="Text"]');
    const field=(await Promise.all(fields.map(async e=>(await e.evaluate(el=>el.value))===codeTitle?e:null))).find(Boolean); assert.ok(field);
    await field.click({clickCount:3}); await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');await page.keyboard.type(designTitle);
    await page.waitForFunction((sel,text)=>document.querySelector(sel)?.textContent===text,{timeout:20000},selector,designTitle);
    await page.click('[data-testid="code-btn"]');await page.waitForSelector('[data-testid="project-code-panel"]');await sourceFile(page,'app/page.tsx');
    await page.waitForFunction((text)=>document.querySelector('.cm-content')?.textContent?.includes(text),{timeout:20000},designTitle);
    if(dir) await page.screenshot({path:`${dir}/${brand}-05-design-result-code.png`});
    await page.click('[data-testid="code-switch-design"]');
    const source=await page.waitForSelector(`.forge-canvas-root [data-forge-id="${second.id}"]`);assert.ok(source);await source.click();
    const coords=await page.evaluate(({a,b})=>{const src=document.querySelector<HTMLElement>(`.forge-canvas-root [data-forge-id="${a}"]`);const dst=document.querySelector<HTMLElement>(`.forge-canvas-root [data-forge-id="${b}"]`);if(!src||!dst||!src.draggable)return null;const s=src.getBoundingClientRect(),d=dst.getBoundingClientRect();return {x:s.x+s.width/2,y:s.y+s.height/2,tx:d.x+d.width/2,ty:d.y+2};},{a:second.id,b:first.id});
    assert.ok(coords,'the selected action must be draggable');await page.mouse.move(coords.x,coords.y);await page.mouse.down();
    for(let i=1;i<=12;i++){await page.mouse.move(coords.x+(coords.tx-coords.x)*i/12,coords.y+(coords.ty-coords.y)*i/12);await new Promise(r=>setTimeout(r,35));}await page.mouse.up();
    await page.waitForFunction(({a,b})=>{const root=document.querySelector('.forge-canvas-root');const x=root?.querySelector(`[data-forge-id="${a}"]`),y=root?.querySelector(`[data-forge-id="${b}"]`);return !!x&&!!y&&!!(x.compareDocumentPosition(y)&Node.DOCUMENT_POSITION_FOLLOWING);},{timeout:10000},{a:second.id,b:first.id});
    if(dir) await page.screenshot({path:`${dir}/${brand}-06-design-drag.png`});
    await page.click('[data-testid="save-btn"]');
    await page.waitForFunction(()=>{const s=document.querySelector('[data-testid="save-state"]');return s?.getAttribute('data-state')==='saved' && s.getAttribute('data-where')==='server';},{timeout:30000});
    const saved=await api(page,`/api/v1/sync?session=${encodeURIComponent(serverSession)}`); assert.ok(saved.ok);
    const restored=saved.body.session.projects.find((p:ForgeProject)=>p.id===id) as ForgeProject; assert.ok(restored);
    assert.equal(find(restored.ast,n=>n.id===title.id)?.props.text,designTitle);
    const savedActions=find(restored.ast,n=>n.id===actions.id);assert.ok(savedActions);
    assert.ok(savedActions.children.findIndex(n=>n.id===second.id)<savedActions.children.findIndex(n=>n.id===first.id),'drag order must persist in saved AST');
    const restoredHome=getExportFiles(restored).find(f=>f.path==='app/page.tsx')!.content;
    assert.ok(restoredHome.indexOf(`data-forge-id="${second.id}"`)<restoredHome.indexOf(`data-forge-id="${first.id}"`),'drag order must be present in generated source');
    assert.equal(restored.codeFiles?.['.env.local'],'E2E_FAKE_VALUE=preserve_me\n');assert.equal(restored.codeFiles?.['notes/user.txt'],'User content retained\n');assert.deepEqual(restored.codeFileIssues,project.codeFileIssues);
    for(const file of generated.filter(f=>f.path!=='app/page.tsx')) assert.equal(getExportFiles(restored).find(f=>f.path===file.path)?.content,file.content,`${brand}: ${file.path} unexpectedly changed`);
    await page.reload({waitUntil:'networkidle2',timeout:60000}); await page.waitForFunction((sel,text)=>document.querySelector(sel)?.textContent===text,{timeout:30000},selector,designTitle);
    await page.click('[data-testid="code-btn"]');await page.waitForSelector('[data-testid="project-code-panel"]');await page.waitForSelector('[data-testid="code-file"][data-file-path="app/page.tsx"]');await sourceFile(page,'app/page.tsx');await page.waitForFunction(text=>document.querySelector('.cm-content')?.textContent?.includes(text),{timeout:20000},designTitle);
    await sourceFile(page,'.env.local');await page.waitForFunction(()=>document.querySelector('.cm-content')?.textContent?.includes('E2E_FAKE_VALUE=preserve_me'));
    // A user-owned comment makes this an unsynced source override: Design edits must
    // not erase it, nor be silently masked by the stale whole-file override.
    await sourceFile(page,'app/page.tsx');
    const comment='// E2E USER COMMENT: preserve exactly\n'; const commented=comment+restoredHome;
    await editorReplace(page,commented);
    await page.waitForFunction(()=>/not shown in Design/.test(document.querySelector('[data-testid="code-sync-status"]')?.textContent??''),{timeout:30000});
    await page.click('[data-testid="code-switch-design"]');
    const selected=await page.waitForSelector(selector);assert.ok(selected);await selected.click();
    await page.waitForFunction(text=>[...document.querySelectorAll<HTMLInputElement>('input[aria-label="Text"]')].some(e=>e.value===text),{},designTitle);
    const inputs=await page.$$('input[aria-label="Text"]');
    const textInput=(await Promise.all(inputs.map(async e=>(await e.evaluate(el=>el.value))===designTitle?e:null))).find(Boolean);assert.ok(textInput);
    const mergedTitle=`${brand.toUpperCase()} Design with user code`;
    await textInput.click({clickCount:3});await page.keyboard.down('Control');await page.keyboard.press('A');await page.keyboard.up('Control');
    const cdp=await page.createCDPSession();await cdp.send('Input.insertText',{text:mergedTitle});await cdp.detach();
    await page.waitForFunction((sel,text)=>document.querySelector(sel)?.textContent===text,{timeout:10000},selector,mergedTitle);
    await page.click('[data-testid="tb-undo"]');await page.waitForFunction((sel,text)=>document.querySelector(sel)?.textContent===text,{timeout:10000},selector,designTitle);
    await page.click('[data-testid="tb-redo"]');await page.waitForFunction((sel,text)=>document.querySelector(sel)?.textContent===text,{timeout:10000},selector,mergedTitle);
    await page.click('[data-testid="code-btn"]');await page.waitForSelector('[data-testid="project-code-panel"]');await sourceFile(page,'app/page.tsx');
    await page.waitForFunction(text=>document.querySelector('.cm-content')?.textContent?.includes(text),{timeout:15000},mergedTitle);
    if(dir) await page.screenshot({path:`${dir}/${brand}-07-merged-user-code.png`});
    await page.click('[data-testid="code-switch-design"]');await page.click('[data-testid="save-btn"]');
    await page.waitForFunction(()=>{const s=document.querySelector('[data-testid="save-state"]');return s?.getAttribute('data-state')==='saved' && s.getAttribute('data-where')==='server';},{timeout:30000});
    const merged=await api(page,`/api/v1/sync?session=${encodeURIComponent(serverSession)}`);const mergedProject=merged.body.session.projects.find((p:ForgeProject)=>p.id===id) as ForgeProject;
    assert.equal(mergedProject.codeFiles?.['app/page.tsx'],commented.replace(designTitle,mergedTitle),'only the exact title should change; all user code must remain');
    await page.reload({waitUntil:'networkidle2',timeout:60000});await page.waitForFunction((sel,text)=>document.querySelector(sel)?.textContent===text,{timeout:30000},selector,mergedTitle);
    await page.click('[data-testid="code-btn"]');await page.waitForSelector('[data-testid="project-code-panel"]');await sourceFile(page,'app/page.tsx');
    const fromCodeTitle=`${brand.toUpperCase()} Code with user comment`;
    const editedWithComment=commented.replace(designTitle,fromCodeTitle);
    await editorReplace(page,editedWithComment);
    await page.waitForFunction(()=>/updated in Design/.test(document.querySelector('[data-testid="code-sync-status"]')?.textContent??''),{timeout:30000});
    if(dir) await page.screenshot({path:`${dir}/${brand}-08-code-with-comment-synced.png`});
    await page.click('[data-testid="code-switch-design"]');await page.waitForFunction((sel,text)=>document.querySelector(sel)?.textContent===text,{timeout:20000},selector,fromCodeTitle);
    await page.click('[data-testid="save-btn"]');await page.waitForFunction(()=>{const s=document.querySelector('[data-testid="save-state"]');return s?.getAttribute('data-state')==='saved'&&s.getAttribute('data-where')==='server';},{timeout:30000});
    const finalSaved=await api(page,`/api/v1/sync?session=${encodeURIComponent(serverSession)}`);const finalProject=finalSaved.body.session.projects.find((p:ForgeProject)=>p.id===id) as ForgeProject;
    assert.equal(finalProject.codeFiles?.['app/page.tsx'],editedWithComment,'the entire user source and comment must survive Code→Design');
    await page.reload({waitUntil:'networkidle2',timeout:60000});await page.waitForFunction((sel,text)=>document.querySelector(sel)?.textContent===text,{timeout:30000},selector,fromCodeTitle);
    // Reorder after a commented Code override exists: the full route source and its
    // child order must both reflect the Canvas move, not leave Code stale.
    const firstNode=await page.$(`.forge-canvas-root [data-forge-id="${first.id}"]`);assert.ok(firstNode);await firstNode.click();
    const reverseCoords=await page.evaluate(({a,b})=>{const src=document.querySelector<HTMLElement>(`.forge-canvas-root [data-forge-id="${a}"]`);const dst=document.querySelector<HTMLElement>(`.forge-canvas-root [data-forge-id="${b}"]`);if(!src||!dst||!src.draggable)return null;const s=src.getBoundingClientRect(),d=dst.getBoundingClientRect();return {x:s.x+s.width/2,y:s.y+s.height/2,tx:d.x+d.width/2,ty:d.y+2};},{a:first.id,b:second.id});
    assert.ok(reverseCoords,'the first action remains draggable with a source override');await page.mouse.move(reverseCoords.x,reverseCoords.y);await page.mouse.down();
    for(let i=1;i<=12;i++){await page.mouse.move(reverseCoords.x+(reverseCoords.tx-reverseCoords.x)*i/12,reverseCoords.y+(reverseCoords.ty-reverseCoords.y)*i/12);await new Promise(r=>setTimeout(r,35));}await page.mouse.up();
    await page.waitForFunction(({a,b})=>{const root=document.querySelector('.forge-canvas-root');const x=root?.querySelector(`[data-forge-id="${a}"]`),y=root?.querySelector(`[data-forge-id="${b}"]`);return !!x&&!!y&&!!(x.compareDocumentPosition(y)&Node.DOCUMENT_POSITION_FOLLOWING);},{timeout:10000},{a:first.id,b:second.id});
    await page.click('[data-testid="save-btn"]');await page.waitForFunction(()=>{const s=document.querySelector('[data-testid="save-state"]');return s?.getAttribute('data-state')==='saved'&&s.getAttribute('data-where')==='server';},{timeout:30000});
    const reordered=await api(page,`/api/v1/sync?session=${encodeURIComponent(serverSession)}`);const reorderedProject=reordered.body.session.projects.find((p:ForgeProject)=>p.id===id) as ForgeProject;const reorderedCode=reorderedProject.codeFiles?.['app/page.tsx'];assert.ok(reorderedCode);
    assert.ok(reorderedCode.indexOf(`data-forge-id="${first.id}"`)<reorderedCode.indexOf(`data-forge-id="${second.id}"`),'Design drag with a commented route override must update saved Code order');
    assert.ok(reorderedCode.startsWith(comment),'Design drag must preserve the complete user comment');assert.ok(reorderedCode.includes(fromCodeTitle),'Design drag must preserve the synchronized text');
    assert.deepEqual(errors,[]);console.log(`PASS ${brand}: Code↔Design with user comment, real drag, undo/redo, save/reload and other files`);
  } catch(e) { if(dir) await page.screenshot({path:`${dir}/${brand}-failure.png`}).catch(()=>{}); console.error(`${brand} E2E failed:`,e);throw e; }
  finally { await page.close(); await deleteSession(serverSession); }
}
try { await run('stripe','Financial infrastructure to grow your revenue'); await run('github','Software still starts with you'); } finally { await browser.close(); }
