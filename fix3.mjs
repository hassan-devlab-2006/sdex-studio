import fs from 'fs';
const env=Object.fromEntries(fs.readFileSync('/tmp/.envp','utf8').split('\n').filter(l=>l.includes('=')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i),l.slice(i+1).replace(/^"|"$/g,'')]}));
process.env.BLOB_READ_WRITE_TOKEN=env.BLOB_READ_WRITE_TOKEN;
const {get,put}=await import('@vercel/blob');
const id='p_XOb3UHwoRqza';
const g=await get(`projects/${id}.json`,{access:'private',useCache:false});
const cur=JSON.parse(await new Response(g.stream).text());
if(cur.rev!==6){console.log('rev',cur.rev);process.exit(1)}
const n=JSON.parse(fs.readFileSync('/tmp/forgeui3.json','utf8'));
cur.ast=n.ast;cur.rev=7;cur.updatedAt=new Date().toISOString();
await put(`projects/${id}.json`,JSON.stringify(cur),{access:'private',allowOverwrite:true,addRandomSuffix:false,contentType:'application/json'});
console.log('rev 7 written');
