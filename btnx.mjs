import pptr from "puppeteer-core";
import { openEditor } from "./open_editor.mjs";
const sl=(ms)=>new Promise(r=>setTimeout(r,ms));
const b=await pptr.launch({executablePath:"/usr/bin/google-chrome",args:["--no-sandbox"]});
const p=await b.newPage();
await p.setViewport({width:1920,height:1080,deviceScaleFactor:1});
await openEditor(p, process.argv[2]); await sl(2500);
console.log(JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll("button")].map(b=>(b.textContent||"").trim()).filter(t=>t && t.length<20).slice(0,60))));
await b.close();
