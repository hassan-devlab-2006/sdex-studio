import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await pptr.launch({executablePath:"/usr/bin/google-chrome",args:["--no-sandbox"]});
const p=await b.newPage();
await p.setViewport({width:1920,height:1080,deviceScaleFactor:1});
await openEditor(p, process.argv[2]); await sl(2500);
const out = await p.evaluate(()=>[...document.querySelectorAll("[data-preview-body]")].map((f,i)=>({
  i,
  root: f.querySelector("[data-forge-id]")?.getAttribute("data-forge-id"),
  texts: [...f.querySelectorAll('[data-forge-type="Text"]')].map(e=>{const r=e.getBoundingClientRect();return {id:e.getAttribute("data-forge-id"),t:(e.innerText||"").trim().slice(0,18),x:Math.round(r.left),y:Math.round(r.top),w:Math.round(r.width)};}).filter(t=>t.t.length>1).slice(0,25),
})));
console.log(JSON.stringify(out,null,1));
await b.close();
