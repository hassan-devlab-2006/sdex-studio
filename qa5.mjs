import {launch,sleep} from './lib2.mjs';
const B='https://sdex-studio.vercel.app';
const reg=await (await fetch(B+'/oauth/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({redirect_uris:['https://claude.ai/api/mcp/auth_callback']})})).json();
const {b,p}=await launch(390,844);
await p.goto(B+'/oauth/authorize?response_type=code&client_id='+encodeURIComponent(reg.client_id)+'&redirect_uri='+encodeURIComponent('https://claude.ai/api/mcp/auth_callback')+'&code_challenge=abc&code_challenge_method=S256&state=s');await sleep(600);
await p.type('input[name=code]','p_wrong.sdex_sk_wrong');await p.click('button');await sleep(1200);
await p.screenshot({path:'/downloads/oauth-authorize.png'});await b.close();
