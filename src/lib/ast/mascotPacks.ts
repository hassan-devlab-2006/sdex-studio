import { uid, type ForgeNode } from "./types";
import { ELEMENTS } from "./registry";

/**
 * Mascot packs: one pack = one character with its colorway, outfit and animation baked in.
 * A pack is a normal Character node, so inserting it copies the character AND its animation
 * into the project in one action. Nothing else is needed to run it.
 */
export type Pack = { id: string; kind: string; family: string; name: string; props: Record<string, string> };

const FAMILIES: Record<string, { label: string; anim: string; expr: string }> = {
  dotty: { label: "Dotty", anim: "bounce", expr: "happy" },
  pinchy: { label: "Pinchy", anim: "wobble", expr: "happy" },
  bitpet: { label: "Bitpet", anim: "hop", expr: "happy" },
  gizmo: { label: "Gizmo", anim: "float", expr: "calm" },
  fluff: { label: "Fluffo", anim: "sway", expr: "happy" },
  bun: { label: "Bun", anim: "hop", expr: "love" },
};

type Way = { n: string; body: string; glow: string; outfit: string; oc: string; tc: string; hat?: string; hc?: string; gl?: string; acc?: string; ac?: string; anim?: string; expr?: string };
// Each colorway: body + glow + an outfit whose colors come from the same palette.
const WAYS: Way[] = [
  { n: "Sunrise", body: "#ff8a5c", glow: "#ffd166", outfit: "hoodie", oc: "#ffb703", tc: "#3a2a1a", hat: "beanie", hc: "#e63946" },
  { n: "Lagoon", body: "#38bdf8", glow: "#5eead4", outfit: "tee", oc: "#0f766e", tc: "#f8fafc", hat: "bucket", hc: "#fde68a", gl: "round" },
  { n: "Grape", body: "#a78bfa", glow: "#f0abfc", outfit: "sweater", oc: "#6d28d9", tc: "#fbcfe8", hat: "beret", hc: "#f472b6", gl: "round", acc: "headphones", ac: "#f0abfc" },
  { n: "Mint", body: "#7bd88f", glow: "#d9f99d", outfit: "overalls", oc: "#2563eb", tc: "#fde047", hat: "cap", hc: "#ef4444" },
  { n: "Formal", body: "#e8ecf4", glow: "#9bb4ff", outfit: "suit", oc: "#20232f", tc: "#c1121f", hat: "tophat", hc: "#c1121f", gl: "monocle", acc: "bowtie", ac: "#c1121f", anim: "bow", expr: "calm" },
  { n: "Black tie", body: "#6b7396", glow: "#e6c36a", outfit: "tux", oc: "#12131a", tc: "#e6c36a", gl: "round", acc: "bowtie", ac: "#e6c36a", anim: "salute", expr: "cool" },
];

export const PACKS: Pack[] = Object.entries(FAMILIES).flatMap(([kind, f]) =>
  WAYS.map((w) => {
    const props: Record<string, string> = {
      kind, expr: w.expr ?? f.expr, rotate: "auto", anim: w.anim ?? f.anim, speed: "1",
      bodyColor: w.body, glowColor: w.glow, outfit: w.outfit, outfitColor: w.oc, trimColor: w.tc,
      hat: w.hat ?? "none", hatColor: w.hc ?? "#d94f4f", glasses: w.gl ?? "none", acc: w.acc ?? "none", accColor: w.ac ?? "#f0b429",
    };
    return { id: `${kind}-${w.n.toLowerCase().replace(/\s+/g, "-")}`, kind, family: f.label, name: `${f.label} ${w.n}`, props };
  }),
);

export const PACK_FAMILIES = Object.entries(FAMILIES).map(([id, f]) => ({ id, label: f.label }));

export function packNode(pack: Pack): ForgeNode {
  const def = ELEMENTS.Character;
  return {
    id: uid("char"),
    type: "Character",
    name: pack.name,
    props: { ...(def.defaults.props ?? {}), ...pack.props },
    style: { ...(def.defaults.style ?? {}) },
    children: [],
  };
}

/** Skins: a colorway plus outfit that can be dropped onto any character already in a design. */
export type Skin = { id: string; name: string; props: Record<string, string> };
export const SKINS: Skin[] = WAYS.map((w) => ({
  id: `skin-${w.n.toLowerCase().replace(/\s+/g, "-")}`,
  name: w.n,
  props: {
    bodyColor: w.body, glowColor: w.glow, outfit: w.outfit, outfitColor: w.oc, trimColor: w.tc,
    topColor: w.oc, hat: w.hat ?? "none", hatColor: w.hc ?? "#d94f4f", glasses: w.gl ?? "none", acc: w.acc ?? "none", accColor: w.ac ?? "#f0b429",
  },
}));

/** Plush set: soft blob characters. Each one is a Character node (kind "plush") that animates on its own and reacts to hover and click. */
export const PLUSH: { id: string; name: string }[] = [
  "puff", "mochi", "tri", "cloud", "bunny", "kit", "drop", "sprout", "boo", "pom", "beanie", "phones", "bear",
].map((id) => ({ id, name: `Plush ${id[0].toUpperCase()}${id.slice(1)}` }));

export function plushNode(p: { id: string; name: string }): ForgeNode {
  const def = ELEMENTS.Character;
  return {
    id: uid("char"), type: "Character", name: p.name,
    props: { ...(def.defaults.props ?? {}), kind: "plush", plush: p.id, anim: "bounce", speed: "1" },
    style: { ...(def.defaults.style ?? {}) }, children: [],
  };
}
