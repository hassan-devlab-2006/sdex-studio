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

/**
 * The role a colour plays in a theme: an exact token, else the nearest token within hand-editing
 * drift. Exact matching first matters: a theme's text and accent can sit a shade apart, and a
 * first-match-wins scan would call an accent background "text" and paint it wrong.
 */
export function tokenRole(value: string, theme: ForgeTheme): keyof ForgeTheme | null {
  if (!isPlainColor(value)) return null;
  const roles: (keyof ForgeTheme)[] = ["canvas", "surface", "surfaceAlt", "border", "text", "muted", "accent", "accentText"];
  let best: keyof ForgeTheme | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const role of roles) {
    const token = theme[role];
    if (!isPlainColor(token)) continue;
    const a = hexToRgb(value);
    const b = hexToRgb(token);
    if (!a || !b) continue;
    const distance = Math.max(...a.map((channel, index) => Math.abs(channel - b[index])));
    if (distance === 0) return role;
    if (distance <= NEAR_TOLERANCE && distance < bestDistance) {
      best = role;
      bestDistance = distance;
    }
  }
  return best;
}

export type AdoptSummary = {
  /** Style values repainted onto the target palette. */
  changed: number;
  /** How many of those were resolved by token role rather than by brightness. */
  byRole: number;
  /** Colours the source palette did not contain, painted by the brightness fallback. */
  byBrightness: number;
};

/**
 * Adopt a target project's palette: every colour that plays a role in the source theme takes the
 * same role in the target, so a selected row stays selected, a muted label stays muted and an
 * accent-filled button stays filled. Colours that were never tokens fall back to the brightness
 * mapping. This is the engine operation insert and drag both call; it returns a new subtree.
 */
export type AdoptParent = { luminance: number; background?: string };

/** The neighbouring surface in the target palette, for a fill that would otherwise disappear into its parent. */
function nextSurface(background: string, target: ForgeTheme): string {
  if (background === target.surface) return target.surfaceAlt;
  if (background === target.surfaceAlt) return target.surface;
  if (background === target.canvas) return target.surfaceAlt;
  return background;
}

export function adoptInto(
  node: ForgeNode,
  source: ForgeTheme,
  target: ForgeTheme,
  summary: AdoptSummary = { changed: 0, byRole: 0, byBrightness: 0 },
  parent?: AdoptParent,
): ForgeNode {
  const style: Record<string, string> = { ...node.style };
  let sourceLuminance = parent?.luminance;

  const paint = (role: keyof ForgeTheme | null, fallback: () => string): string => {
    if (role && isPlainColor(target[role])) {
      summary.changed += 1;
      summary.byRole += 1;
      return target[role];
    }
    summary.changed += 1;
    summary.byBrightness += 1;
    return fallback();
  };

  if (style.background) {
    const background = style.background;
    if (isGradient(background)) {
      style.background = `linear-gradient(150deg, ${target.surfaceAlt} 0%, ${target.surface} 100%)`;
      sourceLuminance = relativeLuminance(target.surface) ?? 0.005;
    } else if (isPlainColor(background)) {
      const lum = relativeLuminance(background) ?? 0;
      sourceLuminance = lum;
      const asAccent = lum > 0.5 && ACCENT_LEAVES.has(node.type);
      const resolved = paint(tokenRole(background, source), () =>
        asAccent ? target.accent : lum > 0.5 ? target.surface : lum < 0.02 ? target.canvas : target.surface,
      );
      // Real templates paint white cards on white screens and near-black panels on near-black
      // canvases. Kept literally, those fills vanish in the new palette, so a fill that lands on
      // its own parent's fill steps to the neighbouring surface.
      const parentBackground = parent?.background;
      let fill = resolved;
      if (parentBackground && isPlainColor(parentBackground) && isPlainColor(fill)) {
        const parentLum = relativeLuminance(parentBackground) ?? 0;
        if (contrast(relativeLuminance(fill) ?? 0, parentLum) < 1.08) {
          fill = nextSurface(fill, target);
          if (isPlainColor(fill) && contrast(relativeLuminance(fill) ?? 0, parentLum) < 1.08) fill = nextSurface(fill, target);
        }
      }
      style.background = fill;
    }
  }

  const background = style.background && isPlainColor(style.background) ? style.background : parent?.background;
  const onAccent = style.background === target.accent;
  const base = sourceLuminance ?? (relativeLuminance(background ?? target.surface) ?? 0.005);

  if (style.color && isPlainColor(style.color)) {
    const lum = relativeLuminance(style.color) ?? 0;
    const strong = contrast(lum, base) > TEXT_CONTRAST;
    const resolved = paint(tokenRole(style.color, source), () =>
      onAccent ? (strong ? target.accentText : target.muted) : strong ? target.text : target.muted,
    );
    const bgLum = background && isPlainColor(background) ? relativeLuminance(background) ?? 0 : null;
    style.color = bgLum !== null && contrast(relativeLuminance(resolved) ?? 0, bgLum) < 3.5 ? target.text : resolved;
  }
  if (style.borderColor && isPlainColor(style.borderColor)) {
    style.borderColor = paint(tokenRole(style.borderColor, source), () => target.border);
  }
  if (style.boxShadow) {
    style.boxShadow = style.boxShadow.replace(/#[0-9a-fA-F]{3,8}/g, "rgba(0,0,0,0.45)");
  }
  if (style.fontFamily || parent === undefined) {
    style.fontFamily = target.font;
  }

  return {
    ...node,
    style,
    children: node.children.map((child) => adoptInto(child, source, target, summary, { luminance: sourceLuminance ?? base, background })),
  };
}

/** True when two themes paint the same, so adopting one for the other is a no-op. */
export function sameTheme(a: ForgeTheme, b: ForgeTheme): boolean {
  return (Object.keys(DEFAULT_THEME) as (keyof ForgeTheme)[]).every((key) => a[key] === b[key]);
}

/** The insert and drag path: a part takes on the palette of the project it lands in. */
export function adoptPart(node: ForgeNode, project: ForgeProject, source: ForgeTheme = DEFAULT_THEME): ForgeNode {
  const target = themeOf(project);
  if (sameTheme(source, target)) return node;
  return adoptInto(node, source, target);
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
