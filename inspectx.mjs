import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await pptr.launch({executablePath:"/usr/bin/google-chrome",args:["--no-sandbox"]});
const p=await b.newPage();
await p.setViewport({width:1920,height:1080,deviceScaleFactor:1});
await openEditor(p, process.argv[2]); await sl(2500);
const out = await p.evaluate(()=>{
  const frame=[...document.querySelectorAll("[data-preview-body]")][0];
  return [...frame.querySelectorAll("[data-forge-id]")].slice(0,26).map(e=>{const r=e.getBoundingClientRect();return {id:e.getAttribute("data-forge-id"),type:e.getAttribute("data-forge-type"),kids:[...e.children].filter(c=>c.matches?.("[data-forge-id]")).map(c=>c.getAttribute("data-forge-type")),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width),h:Math.round(r.height)};});
});
console.log(JSON.stringify(out));
await b.close();
