/** Renders every visible food brand and hard-fails on: repeated image on the home page, text lower than 3:1 contrast on its background, heading-only sections. */
import fs from "node:fs";
import { FAMILIES } from "../src/factory/families/registry.gen";
import { ratio } from "../src/factory/food-sections";

const hidden = new Set<string>(JSON.parse(fs.readFileSync("src/factory/hidden-brands.json", "utf8")));
const fam = FAMILIES.find((f) => f.id === "food")!;
const brands = (Object.values(fam.brands).flat() as any[]).filter((b) => !hidden.has(b.id));
const hex = (h?: string) => !!h && /^#[0-9a-fA-F]{6}$/.test(h);
const errs: string[] = [];
const find = (n: any, name: string): any => (n.name === name ? n : (n.children ?? []).map((c: any) => find(c, name)).find(Boolean));
for (const b of brands) {
  const ast = fam.build(b);
  const home = find(ast, "home screen");
  if (!home) { errs.push(`${b.id}: no home screen`); continue; }
  const seen = new Map<string, number>();
  const walk = (n: any, bg: string, top: boolean) => {
    const st = n.style ?? {};
    const nbg = hex(st.background) ? st.background : bg;
    if (n.type === "Image" && n.props?.src) seen.set(n.props.src, (seen.get(n.props.src) ?? 0) + 1);
    if (hex(st.color) && !(parseFloat(st.opacity ?? "1") < 0.8) && ratio(st.color, nbg) < 3) errs.push(`${b.id}: text "${String(n.props?.text ?? n.props?.content ?? n.name).slice(0, 30)}" ${st.color} on ${nbg} has contrast ${ratio(st.color, nbg).toFixed(2)} (<3)`);
    for (const c of n.children ?? []) walk(c, nbg, false);
  };
  walk(home, b.theme.bg, true);
  for (const [src, k] of seen) if (k > 1) errs.push(`${b.id}: image ${src} appears ${k}x on the home page`);
  const kids: any[] = home.children ?? [];
  for (const k of kids) if (k.name === "Feature" && (k.children ?? []).length === 1 && k.children[0].type === "Text") errs.push(`${b.id}: heading-only section`);
}
if (errs.length) { console.error(errs.join("\n")); console.error(`render-check: ${errs.length} problems in ${brands.length} brands`); process.exit(1); }
console.log(`render-check OK: ${brands.length} brands (no repeated images, contrast >= 3:1)`);
