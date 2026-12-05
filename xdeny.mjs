const B="https://sdex-studio.vercel.app";
const j=async(m,u,k,b)=>{const r=await fetch(B+u,{method:m,headers:{"content-type":"application/json",...(k?{authorization:"Bearer "+k}:{})},body:b?JSON.stringify(b):undefined});let t=await r.text();let d;try{d=JSON.parse(t)}catch{d=t}return{s:r.status,d}};
const mk=async()=>{const w=(await j("POST","/api/v1/workspaces")).d;const ps=[];for(let i=0;i<2;i++){const r=await j("POST",`/api/v1/workspaces/${w.id}/projects`,w.key,{name:"P"+i});ps.push(r.d.id)}return{...w,ps}};
const A=await mk(),Bw=await mk();
console.log("A",A.id,A.ps,"B",Bw.id,Bw.ps);
const mcp=async(proj,key,name,args={})=>{const r=await fetch(`${B}/api/mcp?project=${proj}`,{method:"POST",headers:{"content-type":"application/json",accept:"application/json, text/event-stream",authorization:"Bearer "+key},body:JSON.stringify({jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}})});const t=await r.text();return{s:r.status,t:t.slice(0,160)}};
let bad=0;const chk=(label,ok,info)=>{if(!ok){bad++}console.log(ok?"DENIED":"!!LEAK ",label,info??"")};
const tp=Bw.ps[0];
// positive control
const pc=await mcp(A.id,A.key,"list_projects");console.log("control A list_projects",pc.s,pc.t.slice(0,100));
const tools=[["get_project",{}],["add_node",{parentId:"root",node:{type:"Text",props:{text:"x"}}}],["update_node",{nodeId:"root",patch:{props:{}}}],["remove_node",{nodeId:"root"}],["replace_project",{ast:{id:"root",type:"Page",props:{},style:{},children:[]}}],["rename_project",{name:"hacked"}],["export_code",{}],["delete_project",{}],["restore_project",{}],["list_revisions",{}],["restore_revision",{rev:1}]];
for(const [n,a] of tools){const r=await mcp(A.id,A.key,n,{projectId:tp,...a});const ok=/not found|required|denied|must be/i.test(r.t)||r.s>=400;chk("MCP "+n+" A->B project",ok,r.t.slice(60,150))}
chk("MCP list_trash only own",!(await mcp(A.id,A.key,"list_trash")).t.includes(tp));
chk("MCP list_projects only own",!(await mcp(A.id,A.key,"list_projects")).t.includes(tp));
// connect session at B's project / workspace using A's key
for(const [lab,proj] of [["session=B project",tp],["session=B workspace",Bw.id]]){const r=await mcp(proj,A.key,"get_project",{});chk("MCP "+lab,r.s>=400,r.s+" "+r.t.slice(0,60))}
// projectKey path
const r1=await mcp(tp,A.key,"list_projects");chk("MCP list_projects session=B project w/ A key",r1.s>=400);
// REST
const R=[["GET",`/api/v1/projects/${tp}`],["PUT",`/api/v1/projects/${tp}`,{name:"x"}],["DELETE",`/api/v1/projects/${tp}`],["POST",`/api/v1/projects/${tp}/nodes`,{}],["GET",`/api/v1/projects/${tp}/export`],["GET",`/api/v1/projects/${tp}/activity`],["GET",`/api/v1/workspaces/${Bw.id}/projects`],["POST",`/api/v1/workspaces/${Bw.id}/projects`,{name:"evil"}],["DELETE",`/api/v1/workspaces/${Bw.id}/projects/${tp}`],["POST",`/api/v1/workspaces/${Bw.id}/projects/${tp}`,{}],["GET",`/api/v1/workspaces/${Bw.id}/trash`],["POST",`/api/v1/workspaces/${Bw.id}/adopt`,{projectId:tp,projectKey:A.key}],["POST",`/api/v1/workspaces/${A.id}/projects/${tp}`,{}],["DELETE",`/api/v1/workspaces/${A.id}/projects/${tp}`],["POST",`/api/v1/workspaces/${A.id}/adopt`,{projectId:tp,projectKey:A.key}]];
for(const [m,u,b] of R){const r=await j(m,u,A.key,b);chk(`REST ${m} ${u.replace(tp,"<Bproj>").replace(Bw.id,"<Bws>")}`,r.s>=400,r.s)}
// no key
chk("REST no key",(await j("GET",`/api/v1/projects/${tp}`)).s>=400);
// B intact?
const after=await j("GET",`/api/v1/workspaces/${Bw.id}/projects`,Bw.key);console.log("B projects intact:",after.d.projects?.length,after.d.projects?.map(p=>p.name));
// positive: soft delete/restore within A
const d=await j("DELETE",`/api/v1/workspaces/${A.id}/projects/${A.ps[0]}`,A.key);const tr=await j("GET",`/api/v1/workspaces/${A.id}/trash`,A.key);const rs=await j("POST",`/api/v1/workspaces/${A.id}/projects/${A.ps[0]}`,A.key,{});console.log("own delete",d.s,"trash",tr.d.trash?.length,"restore",rs.s);
const m2=await mcp(A.id,A.key,"delete_project",{projectId:A.ps[1]});const m3=await mcp(A.id,A.key,"list_trash");const m4=await mcp(A.id,A.key,"restore_project",{projectId:A.ps[1]});console.log("mcp own",m2.t.slice(0,60),"|",m3.t.slice(0,80),"|",m4.t.slice(0,60));
console.log("LEAKS:",bad);
