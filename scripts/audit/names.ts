import { TEMPLATE_CATALOG } from "../../src/lib/ast/templates/catalog";
console.log(JSON.stringify(TEMPLATE_CATALOG.map((t,i)=>({i,id:t.id,name:t.name,cat:t.categoryLabel}))));
