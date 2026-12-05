import fs from 'fs';
const p=JSON.parse(fs.readFileSync('/tmp/forgeui.json','utf8'));
function w(n,path,view){const v=n.props?.view||view;const t=(n.props.text||n.props.placeholder||'').slice(0,40);
 if(n.props.set||n.props.showIf||n.type==='Input'||(n.type==='Button'&&!n.props.go)||n.props.go&&n.type!=='Button'&&n.type!=='Row'&&n.type!=='Icon')console.log(v,n.type,n.id.slice(-6),JSON.stringify({t,go:n.props.go,set:n.props.set,showIf:n.props.showIf}));
 (n.children||[]).forEach(c=>w(c,path,v))}
w(p.ast,'', '');
