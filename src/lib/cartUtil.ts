/** Shared cart maths for the editor preview. The exported runtime (codegen/react.ts RT_SOURCE) carries an identical copy. */
export type CartLine = { q: number; p: number; pre: string; suf: string; img: string; has: boolean };
export type Cart = Record<string, CartLine>;
export function parsePrice(s: string): { p: number; pre: string; suf: string } {
  const m = s.match(/^([^\d-]*)(\d[\d,]*\.?\d*)(.*)$/);
  if (!m) return { p: 0, pre: "", suf: "" };
  return { p: parseFloat(m[2].replace(/,/g, "")) || 0, pre: m[1], suf: m[3] };
}
export const cartCount = (c: Cart) => Object.values(c).reduce((a, l) => a + l.q, 0);
export function fmtMoney(n: number, pre: string, suf: string) { return pre + n.toFixed(2).replace(/\.00$/, ".00") + suf; }
export function cartTotal(c: Cart) {
  const ls = Object.values(c);
  const t = ls.reduce((a, l) => a + l.p * l.q, 0);
  return fmtMoney(t, ls[0]?.pre ?? "", ls[0]?.suf ?? "");
}
export function addLine(c: Cart, spec: string): Cart {
  const [name, price, img = ""] = spec.split("|");
  const pr = parsePrice(price ?? "");
  const cur = c[name];
  return { ...c, [name]: { q: (cur?.q ?? 0) + 1, p: pr.p, pre: pr.pre, suf: pr.suf, img, has: !!(price && price.trim()) } };
}
export function bumpLine(c: Cart, name: string, d: number): Cart {
  const cur = c[name]; if (!cur) return c;
  const q = cur.q + d; const next = { ...c };
  if (q <= 0) delete next[name]; else next[name] = { ...cur, q };
  return next;
}
