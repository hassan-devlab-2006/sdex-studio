import {batch,T} from './velalib.mjs';
const W='n_mx6cjd5xw9ljex'; // App window on landing
const ops=[
 {op:'replace_text',nodeId:W,find:'Codex ▾',replace:'Vela ▾'},
 {op:'replace_text',nodeId:W,find:'What should we build?',replace:'What can I do for you?'},
 {op:'replace_text',nodeId:W,find:'GPT-5-Codex High ▾',replace:'vela-pro ▾'},
 {op:'replace_text',nodeId:W,find:'openai ▾',replace:'gateway ▾'},
 {op:'replace_text',nodeId:W,find:'monorepo ▾',replace:'core ▾'},
];
const r=await batch('vela8',ops);
console.log(JSON.stringify(r).slice(0,400));
console.log(T);
