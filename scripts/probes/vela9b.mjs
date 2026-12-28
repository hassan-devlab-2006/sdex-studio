import {id, key} from './velalib.mjs';
const B='https://sdex-studio.vercel.app';
const f=await (await fetch(B+`/api/v1/projects/${id}`,{headers:{authorization:'Bearer '+key}})).json();
for(const s of f.ast.children){
  const st=s.style||{};
  console.log(s.name,'|','height:',st.height,'minHeight:',st.minHeight,'bg:',st.background);
}
