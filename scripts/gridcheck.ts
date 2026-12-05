import { sanitizeNode } from "../src/lib/ast/validate";
import { styleToClasses } from "../src/lib/ast/style";
const mk = (v: string) => ({ id: "g1", type: "Grid", name: "G", props: {}, style: { gridColumns: v, gap: "12px" }, children: [] }) as never;
for (const v of ["repeat(4, 1fr)", "4", "repeat(3,minmax(0,1fr))", "auto-fit", "", "12", "99"]) {
  const clean = sanitizeNode(mk(v), 0, { count: 0 });
  console.log(JSON.stringify({ in: v, out: clean?.style.gridColumns ?? null, classes: styleToClasses({ gridColumns: clean?.style.gridColumns ?? "" }) }));
}
