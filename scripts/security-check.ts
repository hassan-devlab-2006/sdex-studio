import { generateProjectFiles } from "../src/lib/codegen/react";
import { validateProject, sanitizeProject } from "../src/lib/ast/validate";
import type { ForgeProject, ForgeNode } from "../src/lib/ast/types";

const evil: ForgeNode = {
  id: "page",
  type: "Page",
  name: "Page",
  props: {},
  style: { width: "100%", minHeight: "100%", background: "#0a0a0d", color: "#f2f2f4" },
  children: [
    {
      id: "sec1",
      type: "Section",
      name: "../../etc/passwd",
      props: {},
      style: { display: "flex", flexDirection: "column", gap: "8px" },
      children: [
        {
          id: "t1",
          type: "Text",
          name: "inject",
          props: { text: '"><script>alert(1)</script>{process.env.SECRET}' },
          style: { fontSize: "12px", color: "#fff" },
          children: [],
        },
        {
          id: "t2",
          type: "Text",
          name: "classbreak",
          props: { text: "ok" },
          style: { fontSize: '12px"; } } export const pwn = () => { alert(1) }; const x = {"' },
          children: [],
        },
        {
          id: "b1",
          type: "Button",
          name: "btn",
          props: { text: "Click", placeholder: 'a" onMouseOver="alert(1)' },
          style: { background: "javascript:alert(1)", color: "#0a0a0c" },
          children: [],
        },
        {
          id: "i1",
          type: "Image",
          name: "img",
          props: { src: "javascript:alert(1)", alt: 'x" onerror="alert(1)' },
          style: {},
          children: [],
        },
      ],
    },
  ],
};

const project: ForgeProject = { id: "p", name: "evil/../../project", ast: evil };
const report = validateProject(project);
console.log("validation issues:", report.issues.length);
for (const issue of report.issues.slice(0, 8)) console.log(" -", issue.path, "=>", issue.problem);

const files = generateProjectFiles(project);
console.log("files:", files.map((f) => f.path).join(", "));
const page = files.find((f) => f.path === "app/page.tsx")!;
const comp = files.find((f) => f.path.startsWith("components/"))!;
console.log("component path:", comp.path);
console.log("---- component ----");
console.log(comp.content);
const bad = /alert\(1\)/.test(comp.content) && !/{"<script>/.test(comp.content);
console.log("script injection escaped:", /{"<script>/.test(comp.content) || !/alert\(1\)/.test(comp.content));
console.log("javascript: urls present:", /javascript:/i.test(comp.content));
console.log("page has import of sanitized name:", /import .* from "@\/components\/[A-Za-z0-9]+"/.test(page.content));

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
const out = process.argv[2];
if (out) {
  for (const file of files) {
    const target = `${out}/${file.path}`;
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, file.content);
  }
  console.log("wrote", files.length, "files to", out);
}
