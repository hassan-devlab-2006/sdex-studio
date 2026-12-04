import fs from "node:fs";
import { buildTessera } from "./tessera";
const B = "https://sdex-studio.vercel.app";
const { id, key } = JSON.parse(fs.readFileSync("/tmp/tessera-project.json", "utf8"));
const ast = buildTessera();
fs.writeFileSync("/tmp/tessera-ast.json", JSON.stringify(ast));
const r = await fetch(`${B}/api/v1/projects/${id}`, { method: "PUT", headers: { "content-type": "application/json", "authorization": `Bearer ${key}` }, body: JSON.stringify({ ast }) });
console.log("PUT", r.status, (await r.text()).slice(0, 160));
