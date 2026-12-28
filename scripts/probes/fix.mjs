import fs from 'fs';
const env=Object.fromEntries(fs.readFileSync('/tmp/.envp','utf8').split('\n').filter(l=>l.includes('=')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1).replace(/^"|"$/g,'')]}));
process.env.BLOB_READ_WRITE_TOKEN=env.BLOB_READ_WRITE_TOKEN;
const {get,put}=await import('@vercel/blob');
const id='p_XOb3UHwoRqza';
const g=await get(`projects/${id}.json`,{access:'private',useCache:false});
const raw=await new Response(g.stream).text();
const p=JSON.parse(raw);
if(p.rev!==5){console.log('unexpected rev',p.rev);process.exit(1)}
// backup of the static version
await put(`backups/${id}-rev5-before-interactivity.json`,raw,{access:'private',allowOverwrite:false,addRandomSuffix:false,contentType:'application/json'});
const all=[];(function w(n){all.push(n);n.children.forEach(w)})(p.ast);
const byText=(t,type='Button')=>all.filter(n=>n.type===type&&n.props.text===t);
const one=(t,type)=>{const r=byText(t,type);if(r.length!==1)console.log('WARN',t,r.length);return r[0]};
p.ast.props.init='libraryTab=atoms;editorMode=preview;projFilter=all;theme=dark';
const setBtns={'All projects':'projFilter=all','Active':'projFilter=active','Atoms':'libraryTab=atoms','Layouts':'libraryTab=layouts','Patterns':'libraryTab=patterns','Preview':'editorMode=preview','Structure':'editorMode=structure','Dark':'theme=dark','Light':'theme=light'};
for(const [t,v] of Object.entries(setBtns)){const n=one(t);if(n)n.props.set=v}
// projects: search + filter
const search=all.find(n=>n.type==='Input'&&/Search projects/.test(n.props.placeholder||''));
search.props.search='projQ';search.props.placeholder='Search projects';
const projSec=p.ast.children.find(c=>c.props.view==='projects');
const grid=projSec.children.find(c=>c.type==='Grid');
for(const card of grid.children){card.props.searchKey='projQ'}
const relay=grid.children[2];relay.props.showIf='!projFilter=active';
const relayCount=all.find(n=>n.type==='Text'&&n.props.text==='8 screens');if(relayCount)relayCount.props.text='8 screens · draft';
// settings
const dk=one('Dark appearance selected','Text'),lt=one('Light appearance selected','Text');
dk.props.showIf='!theme=light';lt.props.showIf='theme=light';
for(const n of all){if(n.type==='Badge'&&n.props.text==='Inputs are preview-only')n.props.text='Edits stay in this session';if(n.type==='Badge'&&n.props.text==='Preference preview only')n.props.text='Applies to this session'}
p.rev=6;p.updatedAt=new Date().toISOString();
await put(`projects/${id}.json`,JSON.stringify(p),{access:'private',allowOverwrite:true,addRandomSuffix:false,contentType:'application/json'});
fs.writeFileSync('/tmp/forgeui2.json',JSON.stringify(p));
console.log('updated rev',p.rev);
