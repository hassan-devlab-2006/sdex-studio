import {op,batch,outline,kid,dump,call,id,T} from './velalib.mjs';
import {SIDEBAR,SCREENS} from './vela-data.mjs';
let o=await outline();
const scr=n=>o.children.find(c=>c.name===n);
const home=scr('Home screen');
const r1=await batch('restructure',[
 {op:'delete_node',nodeId:scr('pricing screen').id},{op:'delete_node',nodeId:scr('login screen').id},{op:'delete_node',nodeId:scr('about screen').id},
 {op:'patch_node',nodeId:scr('pricing-new screen').id,props:{view:'pricing'},newName:'pricing screen'},
 {op:'patch_node',nodeId:scr('login-new screen').id,props:{view:'login'},newName:'login screen'},
 {op:'patch_node',nodeId:home.id,props:{view:'sessions'},newName:'sessions screen'},
 {op:'patch_node',nodeId:o.id,props:{view0:'landing'},newName:'Vela'},
 {op:'set_texts',nodeId:kid(home,'Sidebar').id,texts:SIDEBAR}]);
console.log(JSON.stringify(r1).slice(0,500));
o=await outline();
const h=o.children.find(c=>c.name==='sessions screen');
dump(kid(kid(h,'Main'),'Approval banner')||h.children[1].children[4],0,4);
dump(kid(h,'Sidebar'),0,1);
console.log(JSON.stringify(T));
