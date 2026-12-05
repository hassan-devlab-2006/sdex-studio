/** Shared card/tile grid maths: pick a column count that splits n evenly; stretch the last row only when no even split exists. */
export function gridSpec(n: number, opts: { max?: number; prefer?: number[]; gap?: number; W?: number } = {}) {
  const max = opts.max ?? 4, gap = opts.gap ?? 16, W = opts.W ?? 1160;
  const prefer = opts.prefer ?? [4, 3, 5];
  let cols = n <= max ? max : prefer.find((c) => c <= max + 1 && n % c === 0) ?? Math.ceil(n / Math.ceil(n / max));
  if (n > max && cols > max + 1) cols = max;
  const w = Math.floor((W - (cols - 1) * gap) / cols) - 1;
  return { cols, w, flex: n >= cols ? "auto" : "none" } as { cols: number; w: number; flex: "auto" | "none" };
}
