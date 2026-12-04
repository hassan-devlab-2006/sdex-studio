import fs from "node:fs";
import { buildTessera } from "./tessera";
const B = "https://sdex-studio.vercel.app";
async function main() {
  const ast = buildTessera();
  fs.writeFileSync("/tmp/tessera-ast.json", JSON.stringify(ast));
  const r = await fetch(`${B}/api/v1/projects`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: "Tessera — sample site", ast }) });
  const j = await r.json();
  console.log(r.status, j.id ?? JSON.stringify(j).slice(0, 300));
  if (j.id) fs.writeFileSync("/tmp/tessera-project.json", JSON.stringify({ id: j.id, key: j.key }));
}
main();
