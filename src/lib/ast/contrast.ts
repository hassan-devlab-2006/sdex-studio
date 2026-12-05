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
