const B='https://sdex-studio.vercel.app';const T=[];
async function call(label,method,path,body,key){const t=performance.now();const r=await fetch(B+path,{method,headers:{'content-type':'application/json',...(key?{authorization:'Bearer '+key}:{})},body:body?JSON.stringify(body):undefined});const txt=await r.text();T.push({label,status:r.status,ms:Math.round(performance.now()-t),kb:+(txt.length/1024).toFixed(1)});try{return JSON.parse(txt)}catch{return txt}}
const t0=performance.now();
const c=await call('create project','POST','/api/v1/projects',{name:'Nile Grill'});const key=c.key,id=c.id;
const op=(l,o)=>call(l,'POST',`/api/v1/projects/${id}/ops`,o,key);
const tl=await op('list_templates',{op:'list_templates',category:'restaurants'});
const I=n=>tl.find(t=>t.name.toLowerCase().startsWith(n)).id;
const r=await op('compose',{op:'compose',base:I('zaatar'),brand:'Nile Grill',
 parts:[{templateId:I('nando'),section:'home/Locations'},{templateId:I('barbeque'),section:'home/Cards'},
        {templateId:I('barbeque'),section:'reserve',link:'Reserve'},{templateId:I('pizza pil'),section:'about',link:'About'},{templateId:I('nando'),section:'locations',link:'Locations'}],
 replace:[{find:'Love regardless',replace:'Grilled the Nile way'},{find:'Your quick casual Lebanese urban eatery',replace:'Charcoal grills, mezze and fresh bread, made to order'},{find:'Restaurants across the UK and in more than 20 countries',replace:'Corniche branch, open daily until midnight'},{find:'Hours vary by restaurant',replace:'Open daily 12pm to 12am'},{find:"Nando's",replace:'Nile Grill',preserve_case:true},{find:'Barbeque Nation',replace:'Nile Grill',preserve_case:true},{find:'Pizza Pilgrims',replace:'Nile Grill',preserve_case:true},{find:'Zaatar w Zeit',replace:'Nile Grill',preserve_case:true}]});
const ex=await call('export (compact list)','GET',`/api/v1/projects/${id}/export?compact=1`,null,key);
const ex2=await call('export (all, no assets)','GET',`/api/v1/projects/${id}/export?assets=0`,null,key);
console.log(JSON.stringify({total_ms:Math.round(performance.now()-t0),T,compose:r,files:ex.files?.length,id,key}));
