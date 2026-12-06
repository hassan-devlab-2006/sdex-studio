import type { ForgeNode, ForgeProject } from "./types";
import { rolesOf } from "./swap";
import { DEFAULT_THEME, themeOf, type ForgeTheme } from "./theme";

/**
 * The look a project actually has on its page.
 *
 * A project carries a theme only when someone set one. A project started from a template does not:
 * its colours are already baked into the document, and the theme it reports is the studio default,
 * which is dark. Inserting a library piece re-baked it onto that default, so a card dropped into a
 * cream page arrived dark grey on a black surface - the studio's own defaults, not the page's.
 *
 * So the look is read from the page itself when there is no theme to read: the surface the page
 * paints, the ink it uses, the accent its buttons carry, its font and its corner radius. A project
 * whose theme someone set keeps that theme, because that is the look they chose.
 */

const HEX = /#[0-9a-fA-F]{6}\b/;
const hexOf = (value: string | undefined): string | null => {
  const found = value?.match(HEX)?.[0];
  return found ? found.toUpperCase() : null;
};

function channels(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

function luminance(hex: string): number {
  const [r, g, b] = channels(hex);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/** How far a colour can be pushed toward the page and still be read as text on it. */
function readableMix(text: string, canvas: string, most = 0.45): string {
  for (let t = most; t > 0; t -= 0.05) {
    const candidate = mix(text, canvas, t);
    if (contrast(candidate, canvas) >= 4.5) return candidate;
  }
  return text;
}

function mix(a: string, b: string, t: number): string {
  const x = channels(a);
  const y = channels(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** A theme built from what a document already paints, for a project that never had one. */
export function themeFromAst(ast: ForgeNode): ForgeTheme {
  const roles = rolesOf(ast);
  const canvas = hexOf(roles.bg) ?? DEFAULT_THEME.canvas;
  const light = luminance(canvas) > 0.5;
  const text = hexOf(roles.text) ?? (light ? "#111111" : DEFAULT_THEME.text);
  const accent = hexOf(roles.accent) ?? text;
  // Surfaces, borders and muted ink are offsets from the page toward its own ink, so a light page
  // gets light surfaces and a dark page gets dark ones without either being hard-coded.
  return {
    canvas,
    surface: mix(canvas, text, light ? 0.06 : 0.08),
    surfaceAlt: mix(canvas, text, light ? 0.12 : 0.16),
    border: mix(canvas, text, light ? 0.18 : 0.26),
    text,
    muted: readableMix(text, canvas),
    accent,
    accentText: luminance(accent) > 0.5 ? "#0A0A0C" : "#FFFFFF",
    font: roles.heading || roles.body || DEFAULT_THEME.font,
    radius: roles.radius || DEFAULT_THEME.radius,
  };
}

/** The theme to bake a piece onto: the one the project was given, or the one its page already shows. */
export function lookOf(project: ForgeProject): ForgeTheme {
  return project.theme ? themeOf(project) : themeFromAst(project.ast);
}
