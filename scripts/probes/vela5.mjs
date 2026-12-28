import {op,batch,outline,kid,dump,id,T} from './velalib.mjs';
import {SCREENS} from './vela-data.mjs';
let o=await outline();
const sc=n=>o.children.find(c=>c.name===n);
const land=sc('landing screen'),price=sc('pricing screen'),login=sc('login screen'),chat=sc('chat screen');
const F=(n,name)=>{let r=null;const w=x=>{if(!r&&x.name===name)r=x;x.children.forEach(w)};w(n);return r};
const ops=[];
// delete floating "Plans & pricing" on app screens
for(const n of o.children){const f=n.children.find(c=>c.type==='Text'&&c.text==='Plans & pricing');if(f)ops.push({op:'delete_node',nodeId:f.id})}
// landing
for(const nm of ['Vela logo','Hero art']) { /* delete images below */ }
const imgs=[];const walkImg=(n)=>{if(n.type==='Image')imgs.push(n);n.children.forEach(walkImg)};
[land,price,login].forEach(walkImg);
imgs.forEach(i=>ops.push({op:'delete_node',nodeId:i.id}));
ops.push({op:'set_texts',nodeId:land.id,texts:['Vela','Overview','Pricing','Docs','Log in','Open dashboard',
 'One assistant for every chat app you use','Vela runs on your own machine and answers on WhatsApp, Telegram, Slack, Discord, iMessage and 20 more channels. Private by default, with agents that keep their own memory.','Open the dashboard','See pricing',
 'What you get','Every channel, one gateway','WhatsApp, Telegram, Slack, Discord, iMessage and Signal connect to a single gateway. Add another with one command.','Agents that stay separate','Route each chat to its own agent with isolated sessions, memory and skills, so work and personal never mix.','Automations that run on time','Schedule daily reports, react to events and keep standing instructions, with approval before anything is sent or spent.',
 'Vela','Your assistant, on your own machine.','Runs on macOS, iOS, Android, Windows and Linux']});
ops.push({op:'set_texts',nodeId:price.id,texts:['Vela','Overview','Pricing','Docs','Log in','Open dashboard','Pricing','Start free on your own machine. Pay only when a team needs to share it.',
 'Personal','$0','/ forever','Run it on your own machine','✓  1 agent and 3 channels','✓  Community plugins','✓  Local memory and logs','✓  Approval before send or spend','✓  Updates with every release','✓  Community support','Get started',
 'Team','$12','/ seat / month','Shared agents for a small team','✓  Unlimited agents and channels','✓  Shared skills and routing rules','✓  Single sign-on','✓  Audit log and retention controls','✓  Priority plugin updates','✓  Email support','Start a trial',
 'Business','Custom','','Self-hosted with help from us','✓  Dedicated onboarding','✓  Security review','✓  Service level agreement','Contact us',
 'Vela','Your assistant, on your own machine.','Runs on macOS, iOS, Android, Windows and Linux']});
ops.push({op:'set_texts',nodeId:login.id,texts:['Welcome back','Sign in to your Vela gateway.','Log in','Back']});
// chat
const side=kid(chat,'Sidebar');
ops.push({op:'set_texts',nodeId:side.id,texts:['Vela','+','New chat','Sessions','Agents','Skills','Workspace','Logs','Channels','Recents','Dark mode toggle','Weekly report','Triage support inbox','Draft: launch email','Refactor scheduler','Plan for Cairo trip','Review onboarding copy','Reconcile invoices','Meeting action items','Fix flaky export test','Pricing page ideas','Translate README']});
ops.push({op:'delete_node',nodeId:F(chat,'Menu').id});
const comp=F(chat,'Composer');ops.push({op:'delete_node',nodeId:kid(comp,'Add menu').id},{op:'delete_node',nodeId:kid(comp,'Model menu').id});
ops.push({op:'replace_text',nodeId:chat.id,find:'Opus 4.6',replace:'vela-pro'},{op:'replace_text',nodeId:chat.id,find:'Claude',replace:'Vela'});
ops.push({op:'set_nav',nodeId:side.id,items:{Sessions:'sessions',Agents:'agents',Skills:'skills',Logs:'logs',Channels:'channels'},active:'none'});
const r=await batch('content',ops);
console.log(r.applied,r.failed,JSON.stringify(r.results.filter(x=>!x.ok)).slice(0,500));
console.log(JSON.stringify(T));
