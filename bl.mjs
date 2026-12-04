import fs from 'fs';
const env=Object.fromEntries(fs.readFileSync('/tmp/.envp','utf8').split('\n').filter(l=>l.includes('=')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1).replace(/^"|"$/g,'')]}));
process.env.BLOB_READ_WRITE_TOKEN=env.BLOB_READ_WRITE_TOKEN;
const {list,get}=await import('@vercel/blob');
const r=await list({prefix:'projects/'});
const count=(n)=>1+(n.children||[]).reduce((a,c)=>a+count(c),0);
for(const b of r.blobs){const g=await get(b.pathname,{access:'private',useCache:false});const p=JSON.parse(await new Response(g.stream).text());console.log(p.id,p.name,'rev',p.rev,'nodes',count(p.ast),p.updatedAt)}
