import { loadTemplateBuild } from "../src/lib/ast/templates/loaders";
async function main() {
  for (const id of ["ref_framer", "ref_hermes_web"]) {
    const b = await loadTemplateBuild(id);
    const root = b!();
    console.log("==", id, root.type, root.name, "children:", root.children.length);
    const dump = (n: any, d = 0) => { if (d > 2) return; console.log(" ".repeat(d * 2) + n.type + " | " + n.name); (n.children || []).slice(0, 12).forEach((c: any) => dump(c, d + 1)); };
    dump(root);
  }
}
main();
