/**
 * Contrast, for the one question a generated page cannot get wrong: can the words be read.
 *
 * A preset section paints its own surface, and a heading that assumes the opposite surface is
 * invisible on it. These helpers read the colours a style actually carries, including the first
 * stop of a gradient, so a test can ask the question with numbers instead of a hex constant.
 */

/** The first colour a CSS value names: #rgb, #rrggbb, or rgb()/rgba(). */
export function firstColor(css: string | undefined): string | null {
  if (!css) return null;
  const hex = css.match(/#([0-9a-f]{3}|[0-9a-f]{6})\b/i);
  if (hex) {
    const v = hex[1]!;
    return v.length === 3 ? `#${v[0]!}${v[0]!}${v[1]!}${v[1]!}${v[2]!}${v[2]!}` : `#${v}`;
  }
  const rgb = css.match(/rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})/i);
  if (rgb) {
    const to = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, "0");
    return `#${to(rgb[1]!)}${to(rgb[2]!)}${to(rgb[3]!)}`;
  }
  if (/\bblack\b/i.test(css)) return "#000000";
  if (/\bwhite\b/i.test(css)) return "#ffffff";
  return null;
}

function channels(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [Number.parseInt(h.slice(0, 2), 16), Number.parseInt(h.slice(2, 4), 16), Number.parseInt(h.slice(4, 6), 16)];
}

/** WCAG relative luminance. */
export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 (identical) to 21 (black on white). AA body text is 4.5. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** The page a section with no background of its own sits on. */
export const PAGE_SURFACE = "#ffffff";

/** The alpha a CSS colour carries: 1 when it names none, 0 for "transparent". */
function alphaOf(css: string): number {
  if (/\btransparent\b/i.test(css)) return 0;
  const rgba = css.match(/rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*([\d.]+)\s*\)/i);
  if (rgba) return Math.max(0, Math.min(1, Number(rgba[1])));
  return 1;
}

/** One colour laid over another, the way a browser paints a translucent fill. */
function over(fg: string, bg: string, alpha: number): string {
  const f = channels(fg);
  const b = channels(bg);
  const to = (i: number) => Math.round(f[i]! * alpha + b[i]! * (1 - alpha)).toString(16).padStart(2, "0");
  return `#${to(0)}${to(1)}${to(2)}`;
}

/**
 * The surface a style really paints, seen from what is behind it.
 *
 * A hairline fill like rgba(128,128,128,0.14) is not a grey surface: over a white page it is a
 * near-white panel and over a dark one it is a near-black one. Reading its channels alone would make
 * the ink rule pick for a mid grey that exists nowhere on the page.
 */
export function surfaceOver(css: string | undefined, behind: string): string | null {
  const color = firstColor(css);
  if (!color) return null;
  const alpha = alphaOf(css!);
  if (alpha <= 0) return null;
  return alpha >= 1 ? color : over(color, behind, alpha);
}
