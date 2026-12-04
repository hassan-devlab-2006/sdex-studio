import type { ForgeNode } from "@/lib/ast/types";
import { BRAND_FONT_FILES } from "./brandfonts.gen";

/**
 * Brand font loading. Text nodes carry the brand's real font as the first
 * name in their fontFamily stack (e.g. "Inter, system-ui, sans-serif").
 * Neither the Studio preview nor an exported app loaded those fonts before:
 * the name only rendered when the visitor happened to have it installed.
 * collectFonts() finds every named, non-generic family in a tree and
 * googleFontsHref() builds one Google Fonts css2 link per family, so a
 * family Google does not carry (a system font like Verdana, or a commercial
 * face) fails alone and simply falls back to the rest of its stack.
 */

/** Generic keywords and system-installed families: never requested from Google Fonts. */
const NO_LOAD = new Set([
  "system-ui", "-apple-system", "blinkmacsystemfont", "segoe ui", "helvetica neue",
  "arial", "helvetica", "verdana", "georgia", "times new roman", "times", "tahoma",
  "trebuchet ms", "courier new", "courier", "impact", "geneva", "palatino linotype",
  "iowan old style", "menlo", "consolas", "sfmono-regular", "ui-monospace",
  "ui-sans-serif", "ui-serif", "ui-rounded", "noto color emoji",
  "sans-serif", "serif", "monospace", "cursive", "fantasy", "emoji", "math", "fangsong",
].map((s) => s.toLowerCase()));

/** Families Google Fonts returns 400 for (commercial or system faces, probed 2026-12-02): never requested, they fall back to the rest of their stack. */
const NOT_ON_GOOGLE = ["ABC Diatype", "ABC Repro", "ABC Social", "AHAMONO", "ALDI SUED VF", "Acumin Pro", "Aeonik", "Apercu", "Arial", "Arial Rounded MT Bold", "Atlassian Sans", "Avenir Next Condensed", "Avis Sans", "Azo Sans", "Brandon Text", "Buenos Aires", "Carhop Sans", "ChelseaRR", "Chicken Sans", "Circular", "Circular Sp", "CohereText", "DroidArabicKufiRegular", "Effra", "EverydaySans", "FT Regola Neue", "Fricolage Grotesque", "Futura Book", "Geneva", "Geomanist", "Gotham", "Graphik", "Hamburg Serial", "Helvetica Rounded", "Hiragino Sans GB", "HouschkaRounded-Light", "Human BBY Digital", "Inter Variable", "JetBrains Sans", "Jumbo The Sans", "La Pontaise", "Larsseit", "Mark for YO", "Meiryo", "Menlo", "Microsoft YaHei", "Monaco", "Neue Montreal", "New MS London", "NotionInter", "NotoSansHans", "OpenMono", "PPNeueMontreal", "Peacock Sans", "Perception", "PingFang SC", "Proxima Nova A", "Riforma", "Roobert", "SFMono-Regular", "STK Bureau Sans", "SamsungOne", "Segoe UI", "Suisse Intl", "Systemia", "TT Norms", "TT Norms Pro", "TWK Lausanne", "Tesco Modern", "Unica77 Cohere Web", "Univers LT Std", "VAG Rounded Std", "Vulf Sans", "Wasabi-Regular", "ZalandoSans", "abcNormal", "futura-pt", "officeworks", "sans-serif", "system-ui", "ui-monospace", "ui-sans-serif", "union", "universalSans"];
const clean = (name: string) => name.trim().replace(/^['"]|['"]$/g, "");

/** Every named, loadable font family used anywhere in the tree, sorted. */
export function collectFonts(root: ForgeNode): string[] {
  const out = new Set<string>();
  (function walk(n: ForgeNode) {
    const ff = (n as unknown as { style?: { fontFamily?: unknown } }).style?.fontFamily ?? n.props.fontFamily;
    if (typeof ff === "string") {
      ff.split(",").map(clean).filter(Boolean).forEach((fam) => {
        if (!NO_LOAD.has(fam.toLowerCase())) out.add(fam);
      });
    }
    n.children.forEach(walk);
  })(root);
  return Array.from(out).sort();
}

/** One css2 stylesheet URL for a single family, text weights only. */
/** True when Google Fonts can serve this family. */
export const onGoogleFonts = (family: string): boolean => !NOT_ON_GOOGLE.some((n) => n.toLowerCase() === family.toLowerCase());

/** One css2 stylesheet URL for a single family, text weights only. */
export function googleFontsHref(family: string): string {
  return `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, "+")}:wght@400;500;600;700;800&display=swap`;
}

/** @font-face rules for a family the generator shipped as woff2 under public/brandfonts/, or "" when none exist. */
export function fontFaceCss(family: string): string {
  const faces = BRAND_FONT_FILES[family.toLowerCase()];
  if (!faces) return "";
  return faces.map((f) => `@font-face{font-family:${JSON.stringify(family)};src:url(${JSON.stringify(f.url)}) format("woff2");font-weight:${f.weight};font-style:${f.style};font-display:swap;}`).join("\n");
}

/** True when the family has local woff2 files (so no Google Fonts request is needed). */
export const hasLocalFont = (family: string): boolean => !!BRAND_FONT_FILES[family.toLowerCase()];
