import fs from "node:fs";
import { FAMILIES } from "../src/factory/families/registry.gen";
const hidden = new Set<string>(JSON.parse(fs.readFileSync("src/factory/hidden-brands.json", "utf8")));
const lum = (h: string) => { const v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
const ratio = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const hex = (h?: any) => typeof h === "string" && /^#[0-9a-fA-F]{6}$/.test(h);
const txtColor = (n: any): string | undefined => { if (hex(n.style?.color)) return n.style.color; for (const c of n.children ?? []) { const t = txtColor(c); if (t) return t; } };
let bad = 0, checked = 0;
for (const fam of FAMILIES as any[]) {
  for (const b of (Object.values(fam.brands).flat() as any[]).filter((x) => !hidden.has(x.id))) {
    let ast: any; try { ast = fam.build(b); } catch { continue; }
    const hero = (function f(n: any): any { if (/^hero$/i.test(n.name || "")) return n; for (const c of n.children ?? []) { const r = f(c); if (r) return r; } })(ast);
    if (!hero) continue;
    const heroBg = hex(hero.style?.background) ? hero.style.background : undefined; if (!heroBg) continue;
    (function walk(n: any) {
      for (const c of n.children ?? []) {
        const bg = c.style?.background; const border = parseInt(c.style?.borderWidth || "0", 10) > 0;
        if (hex(bg) && !border && (c.children?.length || c.props?.text)) {
          const tc = txtColor(c) || (hex(c.style?.color) ? c.style.color : undefined);
          if (tc) { checked++; const rb = ratio(bg, heroBg), rt = ratio(tc, bg);
            if (rb < 1.8 || rt < 3) { bad++; console.log(`${fam.id}/${b.id}: "${c.name}" bg ${bg} on hero ${heroBg} = ${rb.toFixed(2)}, text ${tc} on bg = ${rt.toFixed(2)}`); } }
        }
        walk(c);
      }
    })(hero);
  }
}
console.log(`checked ${checked} buttons-like nodes, ${bad} flagged`);
