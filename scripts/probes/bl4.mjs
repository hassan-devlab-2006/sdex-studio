import fs from 'fs';
const p=JSON.parse(fs.readFileSync('/tmp/forgeui.json','utf8'));
const want=process.argv[2];
const sec=p.ast.children.find(c=>c.props.view===want);
function w(n,d){const t=(n.props.text||n.props.placeholder||'').slice(0,34);console.log(' '.repeat(d)+n.type+' '+n.id.slice(-4)+(t?' "'+t+'"':'')+(n.props.go?' go='+n.props.go:'')+(n.props.set!==undefined?' set='+n.props.set:'')+(n.props.showIf?' if='+n.props.showIf:''));if(d<6)(n.children||[]).forEach(c=>w(c,d+1))}
w(sec,0)
