import type { ForgeNode, ForgeProject } from "./types";

/**
 * A project theme is a small set of tokens. Every style in the AST is baked
 * from these tokens, so export needs no runtime theming: the generated code is
 * plain Tailwind. Inserting a library piece re-bakes it onto the target theme.
 */
export type ForgeTheme = {
  canvas: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentText: string;
  font: string;
  radius: string;
};

export const DEFAULT_THEME: ForgeTheme = {
  canvas: "#0a0a0d",
  surface: "#101014",
  surfaceAlt: "#1b1b21",
  border: "#26262e",
  text: "#f2f2f4",
  muted: "#8a8a93",
  accent: "#f3f3f5",
  accentText: "#0a0a0c",
  font: "Inter, system-ui, sans-serif",
  radius: "10px",
};

export const THEME_COLOR_FIELDS: { key: keyof ForgeTheme; label: string }[] = [
  { key: "canvas", label: "Canvas" },
  { key: "surface", label: "Surface" },
  { key: "surfaceAlt", label: "Surface alt" },
  { key: "border", label: "Border" },
  { key: "text", label: "Text" },
  { key: "muted", label: "Muted text" },
  { key: "accent", label: "Accent" },
  { key: "accentText", label: "On accent" },
];

export function themeOf(project: ForgeProject): ForgeTheme {
  return { ...DEFAULT_THEME, ...(project.theme ?? {}) };
}

function hexToRgb(value: string): [number, number, number] | null {
  const raw = value.trim();
  if (!raw.startsWith("#")) return null;
  let hex = raw.slice(1);
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  if (hex.length !== 6 || /[^0-9a-fA-F]/.test(hex)) return null;
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

const isGradient = (value: string) => /gradient\(/i.test(value);
const isPlainColor = (value: string) => Boolean(hexToRgb(value));

function relativeLuminance(value: string): number | null {
  const rgb = hexToRgb(value);
  if (!rgb) return null;
  const [r, g, b] = rgb.map((channel) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: number, b: number): number {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const ACCENT_LEAVES = new Set(["Button", "Badge"]);
const TEXT_CONTRAST = 7.5;

/**
 * Re-bake a subtree onto a theme. Used when a piece moves between projects:
 * a light template dropped into a dark project comes out dark, in that
 * project's colors, border tone, accent and font. Contrast relationships are
 * preserved, so primary text stays primary and muted stays muted.
 */
export function retheme(node: ForgeNode, theme: ForgeTheme, parentLuminance?: number): ForgeNode {
  const style: Record<string, string> = { ...node.style };
  let sourceLuminance = parentLuminance;

  if (style.background) {
    const background = style.background;
    if (isGradient(background)) {
      style.background = `linear-gradient(150deg, ${theme.surfaceAlt} 0%, ${theme.surface} 100%)`;
      sourceLuminance = relativeLuminance(theme.surface) ?? 0.005;
    } else if (isPlainColor(background)) {
      const lum = relativeLuminance(background) ?? 0;
      sourceLuminance = lum;
      const asAccent = lum > 0.5 && ACCENT_LEAVES.has(node.type);
      style.background = asAccent ? theme.accent : lum > 0.5 ? theme.surface : lum < 0.02 ? theme.canvas : theme.surface;
    }
  }

  const onAccent = style.background === theme.accent;
  const base = sourceLuminance ?? (relativeLuminance(theme.surface) ?? 0.005);

  if (style.color && isPlainColor(style.color)) {
    const lum = relativeLuminance(style.color) ?? 0;
    const strong = contrast(lum, base) > TEXT_CONTRAST;
    style.color = onAccent ? (strong ? theme.accentText : theme.muted) : strong ? theme.text : theme.muted;
  }
  if (style.borderColor && isPlainColor(style.borderColor)) {
    style.borderColor = theme.border;
  }
  if (style.boxShadow) {
    style.boxShadow = style.boxShadow.replace(/#[0-9a-fA-F]{3,8}/g, "rgba(0,0,0,0.45)");
  }
  if (style.fontFamily) {
    style.fontFamily = theme.font;
  }

  if (parentLuminance === undefined) {
    style.fontFamily = theme.font;
  }

  return {
    ...node,
    style,
    children: node.children.map((child) => retheme(child, theme, sourceLuminance)),
  };
}

const NEAR_TOLERANCE = 8;

/** True when two colors are the same token with rounding or hand-editing drift. */
function nearColor(value: string, token: string): boolean {
  if (value === token) return true;
  const a = hexToRgb(value);
  const b = hexToRgb(token);
  if (!a || !b) return false;
  return a.every((channel, index) => Math.abs(channel - b[index]) <= NEAR_TOLERANCE);
}

/** Swap the token values of one theme for another, across a project. */
export function retoken(node: ForgeNode, from: ForgeTheme, to: ForgeTheme): ForgeNode {
  const next: Record<string, string> = {};
  for (const [key, value] of Object.entries(node.style)) {
    if (key === "fontFamily") {
      next[key] = to.font;
      continue;
    }
    if (key === "background" && isGradient(value)) {
      const wasGradient = Object.values(from).some((token) => value.includes(token));
      next[key] = wasGradient
        ? `linear-gradient(150deg, ${to.surfaceAlt} 0%, ${to.surface} 100%)`
        : value;
      continue;
    }
    let swapped = value;
    for (const tokenKey of Object.keys(from) as (keyof ForgeTheme)[]) {
      if (from[tokenKey] !== to[tokenKey] && nearColor(value, from[tokenKey])) {
        swapped = to[tokenKey];
        break;
      }
    }
    next[key] = swapped;
  }
  return {
    ...node,
    style: next,
    children: node.children.map((child) => retoken(child, from, to)),
  };
}

export function retokenProject(project: ForgeProject, from: ForgeTheme, to: ForgeTheme): ForgeProject {
  const ast = retoken(project.ast, from, to);
  return {
    ...project,
    theme: to,
    ast: { ...ast, style: { ...ast.style, fontFamily: to.font } },
  };
}
