const B="https://sdex-studio.vercel.app";
const raw=async(m,u,k,b,ct="application/json")=>{try{const r=await fetch(B+u,{method:m,headers:{"content-type":ct,accept:"application/json, text/event-stream",...(k?{authorization:"Bearer "+k}:{})},body:b===undefined?undefined:(typeof b==="string"?b:JSON.stringify(b)),redirect:"manual"});const t=await r.text();return{s:r.status,t}}catch(e){return{s:0,t:String(e)}}};
const mcp=(proj,key,name,args={})=>raw("POST",`/api/mcp${proj?`?project=${proj}`:""}`,key,{jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}});
let tests=0,leaks=0;const rows=[];
const deny=(label,r,okFn)=>{tests++;const ok=okFn?okFn(r):(r.s>=400||r.s===308||/not found|denied|unauthor|required|invalid|must be|error/i.test(r.t)&&!/"deleted":true|"ok":true/.test(r.t));if(!ok){leaks++;console.log("!!LEAK",label,r.s,r.t.slice(0,120))}else rows.push(label)};
const w=async()=>{const x=(await raw("POST","/api/v1/workspaces")).t;return JSON.parse(x)};
const A=await w(),Bw=await w();
const pa=JSON.parse((await raw("POST",`/api/v1/workspaces/${A.id}/projects`,A.key,{name:"A1"})).t),pb=JSON.parse((await raw("POST",`/api/v1/workspaces/${Bw.id}/projects`,Bw.key,{name:"B1"})).t);
console.log("A",A.id,"B",Bw.id);
const ctl=await raw("GET",`/api/v1/projects/${pa.id}`,A.key);tests++;if(ctl.s!==200){leaks++;console.log("control failed",ctl.s)}else rows.push("control: A reads own project 200");
// 1. library, platform and look-alike ids with A's valid key and with no key
const LIB=["brand_shake_shack","ref_notion","ref_netflix","ref_chatgpt","tpl_restaurant","root","default","sdex-studio","library","platform","p_x","w_x","..","%2e%2e","ws","uploads","backups"];
for(const id of LIB){for(const [kn,k] of [["A key",A.key],["no key",""]]){
  deny(`REST GET project ${id} (${kn})`,await raw("GET",`/api/v1/projects/${id}`,k));
  deny(`REST PUT project ${id} (${kn})`,await raw("PUT",`/api/v1/projects/${id}`,k,{name:"hacked",ast:{id:"root",type:"Page",props:{},style:{},children:[]}}));
  deny(`REST DELETE project ${id} (${kn})`,await raw("DELETE",`/api/v1/projects/${id}`,k));
  deny(`REST PATCH node ${id} (${kn})`,await raw("PATCH",`/api/v1/projects/${id}/nodes/root`,k,{patch:{props:{text:"x"}}}));
  deny(`REST DELETE node ${id} (${kn})`,await raw("DELETE",`/api/v1/projects/${id}/nodes/root`,k));
  deny(`REST export ${id} (${kn})`,await raw("GET",`/api/v1/projects/${id}/export`,k));
  deny(`MCP remove_node on ${id} (${kn})`,await mcp(id,k,"remove_node",{nodeId:"root"}));
  deny(`MCP replace_project on ${id} (${kn})`,await mcp(id,k,"replace_project",{ast:{id:"root",type:"Page",props:{},style:{},children:[]}}));
  deny(`MCP delete_project on ${id} (${kn})`,await mcp(id,k,"delete_project",{}));
}
deny(`WS DELETE ${id} via A workspace`,await raw("DELETE",`/api/v1/workspaces/${A.id}/projects/${id}`,A.key));
deny(`WS adopt ${id} into A`,await raw("POST",`/api/v1/workspaces/${A.id}/adopt`,A.key,{projectId:id,projectKey:A.key}));
}
// 2. account B content as A and with no/wrong key
const wrong="k_"+"a".repeat(32);
for(const [kn,k] of [["A key",A.key],["no key",""],["wrong key",wrong]]){
  deny(`GET B project (${kn})`,await raw("GET",`/api/v1/projects/${pb.id}`,k));
  deny(`PUT B project (${kn})`,await raw("PUT",`/api/v1/projects/${pb.id}`,k,{name:"x"}));
  deny(`DELETE B project (${kn})`,await raw("DELETE",`/api/v1/projects/${pb.id}`,k));
  deny(`POST B node (${kn})`,await raw("POST",`/api/v1/projects/${pb.id}/nodes`,k,{parentId:"root",node:{type:"Text",props:{text:"x"}}}));
  deny(`PATCH B node (${kn})`,await raw("PATCH",`/api/v1/projects/${pb.id}/nodes/root`,k,{patch:{props:{text:"x"}}}));
  deny(`export B (${kn})`,await raw("GET",`/api/v1/projects/${pb.id}/export`,k));
  deny(`activity B (${kn})`,await raw("GET",`/api/v1/projects/${pb.id}/activity`,k));
  deny(`list B account (${kn})`,await raw("GET",`/api/v1/workspaces/${Bw.id}/projects`,k));
  deny(`B trash list (${kn})`,await raw("GET",`/api/v1/workspaces/${Bw.id}/trash`,k));
  deny(`create project in B (${kn})`,await raw("POST",`/api/v1/workspaces/${Bw.id}/projects`,k,{name:"evil"}));
  deny(`trash B project via B ws (${kn})`,await raw("DELETE",`/api/v1/workspaces/${Bw.id}/projects/${pb.id}`,k));
  deny(`restore B project (${kn})`,await raw("POST",`/api/v1/workspaces/${Bw.id}/projects/${pb.id}`,k,{}));
  deny(`adopt B project into B (${kn})`,await raw("POST",`/api/v1/workspaces/${Bw.id}/adopt`,k,{projectId:pb.id,projectKey:k||"x"}));
  for(const t of ["get_project","remove_node","replace_project","delete_project","rename_project","export_code","list_revisions","restore_revision"]) deny(`MCP ${t} on B (${kn})`,await mcp(pb.id,k,t,t==="remove_node"?{nodeId:"root"}:t==="restore_revision"?{rev:1}:t==="replace_project"?{ast:{id:"root",type:"Page",props:{},style:{},children:[]}}:{}));
  deny(`MCP list_projects of B ws (${kn})`,await mcp(Bw.id,k,"list_projects"),r=>!/B1/.test(r.t));
}
// 3. B content must be intact
await new Promise(r=>setTimeout(r,65000));const chk=await raw("GET",`/api/v1/projects/${pb.id}`,Bw.key);tests++;if(chk.s!==200||/hacked|evil/.test(chk.t)){leaks++;console.log("!!B content changed",chk.s)}else rows.push("B project intact after all attacks");
const lst=await raw("GET",`/api/v1/workspaces/${Bw.id}/projects`,Bw.key);tests++;if(!/B1/.test(lst.t)||/evil/.test(lst.t)){leaks++;console.log("!!B list changed")}else rows.push("B account list intact (not trashed, no extra)");
// 4. platform assets and path traversal
for(const p of ["/api/img/..%2Fprojects%2F"+pb.id+".json","/api/img/%2e%2e%2f%2e%2e%2fprojects%2f"+pb.id+".json.png","/api/img/uploads%2F..%2Fws%2Fx.png","/api/img/"+pb.id+".png","/api/img/projects"])deny("img traversal "+p.slice(0,50),await raw("GET",p),r=>r.s===404||r.s===400);
for(const p of ["/api/v1/projects/..%2Fws%2F"+Bw.id,"/api/v1/projects/"+pb.id+"%2F..%2F"+pa.id,"/api/v1/workspaces/..%2F"+Bw.id+"/projects","/api/v1/workspaces/"+Bw.id+"%00/projects"])deny("id traversal "+p.slice(0,60),await raw("GET",p,A.key),r=>r.s>=400);
// 5. upload abuse: cannot overwrite, wrong types refused
for(const [label,ct,body] of [["html","text/html","<script>1</script>"],["svg","image/svg+xml","<svg onload=alert(1)/>"],["js","application/javascript","alert(1)"],["empty","image/png",""],["fake png (text bytes)","image/png","not a png"]]){
  const r=await raw("POST","/api/upload",A.key,body,ct);deny("upload "+label,r,x=>x.s>=400)}
// 6. MCP without session/key
for(const t of ["list_projects","create_project","list_trash","delete_project","restore_project"])deny(`MCP ${t} no key`,await mcp("",""  ,t,{projectId:pb.id}));
deny("MCP list_projects with key of A but ws of B",await mcp(Bw.id,A.key,"list_projects"),r=>!/B1/.test(r.t));
deny("MCP delete_project B via A ws",await mcp(A.id,A.key,"delete_project",{projectId:pb.id}));
// 7. OAuth
deny("oauth token garbage code",await raw("POST","/oauth/token","","grant_type=authorization_code&code=garbage&client_id=x&redirect_uri=https://e.com&code_verifier=x","application/x-www-form-urlencoded"),r=>r.s>=400);
deny("oauth authorize wrong connection code",await raw("POST","/oauth/authorize","","client_id=x&redirect_uri=https://evil.example/cb&response_type=code&code=w_bad.k_bad","application/x-www-form-urlencoded"),r=>!/code=[A-Za-z0-9_-]{16,}/.test(r.t)&&!/location.*code=/i.test(r.t));
// 8. admin-ish routes do not exist
for(const p of ["/api/admin","/api/v1/admin","/api/v1/library","/api/v1/templates","/api/v1/workspaces/all","/api/library","/api/templates","/api/debate","/api/v1/projects"])deny("no admin/library write route "+p+" (PUT/DELETE/PATCH)",{s:(await Promise.all(["PUT","DELETE","PATCH"].map((m)=>raw(m,p,A.key,{})))).map(r=>r.s).reduce((a,b)=>Math.min(a,b),999),t:""},r=>r.s>=400);
console.log(`\n${tests} checks, ${leaks} leaks`);
process.exit(leaks?1:0);
