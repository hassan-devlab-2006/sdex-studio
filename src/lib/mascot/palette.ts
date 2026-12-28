/**
 * The mascot palette, in JavaScript.
 *
 * These colours never pass through CSS: they are handed to three.js as material and light colours, and
 * three.js parses the string itself. A `var(--token)` here would be a colour it cannot read, which is
 * why the 3D characters keep their own palette instead of reading the app's tokens. Same idea though:
 * a colour named once, in one place, so a body or a skin tone changes without hunting through geometry.
 */

/** The body colour of each agent character, by kind. */
export const AGENT_BODY_COLOR: Record<string, string> = {
  bolt: "#e8ecf4",
  blob: "#7bd88f",
  chibi: "var(--fg-1)",
  orb: "#c9d6ff",
  catbot: "#ffd6a5",
  cube: "#ffcf5c",
  ghost: "#f4f4fb",
  dotty: "#ff8a5c",
  pinchy: "#e8643c",
  bitpet: "#6ec1ff",
  fluff: "#eef3fb",
  bun: "#f6d9e6",
  gizmo: "#ffd166",
};

/** Skin tones, lightest first. */
export const SKIN_TONES = ["#f6d5b8", "#e8b896", "#c68e66", "#8d5a3b", "#5c3a24"];

/** What the accessories and the small effects are made of. */
export const MASCOT = {
  /** Crowns and anything else that should read as metal. */
  gold: "#f5c542",
  /** A heart, a blush, a highlight that should feel warm. */
  warm: "#ff5c7a",
  /** Pure white: what shade() lightens toward. */
  white: "#ffffff",
  /** Pure black: what shade() darkens toward. */
  black: "#000000",
  /** The outline ink used by the flat parts. */
  ink: "#3d5bd9",
} as const;
