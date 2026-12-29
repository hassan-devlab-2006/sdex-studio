import { FAMILIES } from "../../src/factory/families/registry.gen";
import { generateProjectFiles } from "../../src/lib/codegen/react";
const bad: string[] = []; let n = 0;
for (const f of FAMILIES) {
  for (const [dom, list] of Object.entries(f.brands) as any) {
    for (const b of (list as any[]).slice(0, 3)) {
      n++;
      try {
        const files = generateProjectFiles({ id: "x", name: b.name, ast: f.build(b) } as any);
        const all = files.map((x: any) => x.content).join("\n");
        const hits: string[] = [];
        if (/>\s*undefined\s*</.test(all) || /"undefined"/.test(all)) hits.push("undefined");
        if (/NaN/.test(all)) hits.push("NaN");
        if (/\[object Object\]/.test(all)) hits.push("objectObject");
        if (/>\s*null\s*</.test(all)) hits.push("null");
        if (/See menu|approximate|unverified/i.test(all)) hits.push("hedgeText");
        if (hits.length) bad.push(`${f.id}/${dom}/${b.id}: ${hits.join(",")}`);
      } catch (e: any) { bad.push(`${f.id}/${dom}/${b.id}: THROW ${e.message.slice(0, 80)}`); }
    }
  }
}
console.log("checked", n, "brands; issues", bad.length);
console.log(bad.slice(0, 25).join("\n"));
