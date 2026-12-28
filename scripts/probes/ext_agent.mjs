import fs from 'node:fs';
const conn = JSON.parse(JSON.parse(fs.readFileSync('/home/sandbox/forge/studio.env.json','utf8')).conn);
const ENV = conn.id;
const BASE='https://sdex-studio.vercel.app';
const TOK=process.argv[2];
const H={authorization:`Bearer ${TOK}`,'content-type':'application/json'};
const post=async(p,b)=>{const r=await fetch(`${BASE}/api/v1/env/${ENV}${p}`,{method:'POST',headers:H,body:JSON.stringify(b)});const j=await r.json();if(!r.ok)console.log('ERR',p,JSON.stringify(j).slice(0,300));return j;};
const claim=await post('/turns',{wait:5});
if(!claim.turn){ console.log('NO TURN'); process.exit(0); }
const t=claim.turn; console.log('TURN', t.text);
await post('/act',{op:'say',text:'On it. I am working in this environment now, one real command at a time.'});
let r=await post('/act',{op:'exec',cmd:'pwd && ls -la && python3 --version'});
console.log('exec1', r.exitCode);
const html=`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Halcyon Coffee Roasters</title><link rel="stylesheet" href="styles.css"></head>
<body>
<header class="bar"><span class="mark">Halcyon</span><nav><a href="#beans">Beans</a><a href="#visit">Visit</a></nav></header>
<main>
<section class="hero"><p class="eyebrow">Small-batch roasting</p><h1>Coffee roasted the week you drink it.</h1>
<p class="lede">We roast in small batches on Tuesdays and ship the same week. Three beans on the shelf, nothing older than ten days.</p>
<a class="cta" href="#beans">See this week's beans</a></section>
<section id="beans" class="grid"><article><h2>Kochere</h2><p class="origin">Ethiopia · washed</p><p>Bergamot, white peach, jasmine. Bright and clean in a filter.</p></article>
<article><h2>El Vergel</h2><p class="origin">Colombia · washed</p><p>Red apple, caramel, cocoa nib. The one we drink every morning.</p></article>
<article><h2>Bensa</h2><p class="origin">Ethiopia · natural</p><p>Blueberry, dark chocolate, a long finish. Best as espresso.</p></article></section>
<section id="visit" class="visit"><h2>Roastery</h2><p>Open Thursday to Sunday, 8 to 4. Cupping table on Saturdays.</p></section>
</main>
<footer><span>Halcyon Coffee Roasters</span><span>Roasted this week</span></footer>
</body></html>`;
const css=`*{box-sizing:border-box}body{margin:0;background:#0f0e0c;color:#efeae1;font:16px/1.6 ui-sans-serif,system-ui,sans-serif}
.bar{display:flex;align-items:center;justify-content:space-between;padding:22px 48px;border-bottom:1px solid #262320}
.mark{font-weight:600;letter-spacing:.14em;text-transform:uppercase;font-size:13px}
nav a{color:#b9b1a4;text-decoration:none;margin-left:24px;font-size:14px}
.hero{padding:96px 48px 72px;max-width:820px}
.eyebrow{color:#c08a4a;font-size:12px;letter-spacing:.16em;text-transform:uppercase;margin:0 0 18px}
h1{font-size:52px;line-height:1.08;margin:0 0 20px;font-weight:600;letter-spacing:-.02em}
.lede{color:#a9a196;max-width:560px;margin:0 0 28px}
.cta{display:inline-block;background:#efeae1;color:#141210;padding:12px 20px;border-radius:4px;text-decoration:none;font-size:14px;font-weight:600}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:#262320;border-top:1px solid #262320;border-bottom:1px solid #262320}
.grid article{background:#0f0e0c;padding:36px 32px}
h2{font-size:20px;margin:0 0 6px;font-weight:600}
.origin{color:#7d766c;font-size:12px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 14px}
.grid p{color:#a9a196;margin:0;font-size:14.5px}
.visit{padding:64px 48px;max-width:820px}
footer{display:flex;justify-content:space-between;padding:24px 48px;border-top:1px solid #262320;color:#7d766c;font-size:12.5px}
@media(max-width:760px){.grid{grid-template-columns:1fr}.hero{padding:64px 24px}h1{font-size:36px}.bar,.visit,footer{padding-left:24px;padding-right:24px}}`;
await post('/act',{op:'write',files:[{path:'index.html',content:html},{path:'styles.css',content:css}]});
r=await post('/act',{op:'exec',cmd:'ls -la && wc -c index.html styles.css'});
console.log('exec2', r.exitCode, (r.stdout||'').slice(0,200));
const s=await post('/act',{op:'serve',port:3000});
console.log('SERVE', s.url);
await new Promise(x=>setTimeout(x,2500));
r=await post('/act',{op:'exec',cmd:'curl -s -o /dev/null -w "http %{http_code} %{size_download} bytes" http://127.0.0.1:3000/ && echo && head -c 120 index.html'});
console.log('verify', r.exitCode, (r.stdout||'').slice(0,160));
await post('/act',{op:'say',text:'Built a one-page site for Halcyon Coffee Roasters in the workspace: index.html and styles.css, served on port 3000. The check above is a real request to the running server.'});
await post('/report',{turnId:t.id,status:'done',summary:'Wrote index.html and styles.css, started the server on port 3000 and confirmed it answers over HTTP.'});
console.log('DONE');
